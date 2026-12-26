"""Churn pipeline unit tests, including strict temporal leakage verification."""

from pathlib import Path

import lightgbm as lgb
import numpy as np
import pandas as pd

from ml.churn.explain import explain_predictions
from ml.churn.features import ALL_FEATURES, build_category_vocabs, build_snapshot_features

FIXTURES = Path("tests/fixtures")


def _load_fixtures():
    articles = pd.read_csv(FIXTURES / "synthetic_articles.csv", dtype={"article_id": str})
    customers = pd.read_csv(FIXTURES / "synthetic_customers.csv", dtype={"customer_id": str})
    tx = pd.read_csv(FIXTURES / "synthetic_transactions.csv", dtype={"customer_id": str, "article_id": str})
    tx["t_dat"] = pd.to_datetime(tx["t_dat"])
    return tx, articles, customers


def test_no_future_data_leakage_in_features():
    """Mutating or injecting transactions on/after snapshot T must NOT change any feature value."""
    tx, articles, customers = _load_fixtures()
    vocabs = build_category_vocabs(articles, customers)
    snapshot = "2020-03-01"

    base_feats = build_snapshot_features(tx, articles, customers, snapshot, vocabs=vocabs, compute_labels=False)
    assert len(base_feats) > 0

    # Inject extreme future rows dated ON T and AFTER T for every customer in the cohort
    future_rows = []
    for cid in base_feats["customer_id"].tolist()[:50]:
        future_rows.append(
            {
                "t_dat": pd.Timestamp("2020-03-01"),  # exactly T -> MUST be excluded from features
                "customer_id": cid,
                "article_id": str(articles["article_id"].iloc[0]),
                "price": 999.0,
                "sales_channel_id": 2,
            }
        )
        future_rows.append(
            {
                "t_dat": pd.Timestamp("2020-03-15"),  # after T -> MUST be excluded from features
                "customer_id": cid,
                "article_id": str(articles["article_id"].iloc[1]),
                "price": 500.0,
                "sales_channel_id": 1,
            }
        )
    tx_poisoned = pd.concat([tx, pd.DataFrame(future_rows)], ignore_index=True)
    poisoned_feats = build_snapshot_features(
        tx_poisoned, articles, customers, snapshot, vocabs=vocabs, compute_labels=False
    )

    pd.testing.assert_frame_equal(
        base_feats[ALL_FEATURES + ["avg_60d_spend"]].reset_index(drop=True),
        poisoned_feats[ALL_FEATURES + ["avg_60d_spend"]].reset_index(drop=True),
        check_exact=False,
        atol=1e-9,
    )


def test_days_since_last_purchase_strictly_positive():
    tx, articles, customers = _load_fixtures()
    feats = build_snapshot_features(tx, articles, customers, "2020-07-01", compute_labels=True)
    assert (feats["days_since_last_purchase"] >= 1).all()
    assert set(feats["churn"].unique()).issubset({0, 1})


def test_lightgbm_explain_produces_plain_sentences():
    model_path = Path("models/churn_lgbm.txt")
    if not model_path.exists():
        return
    booster = lgb.Booster(model_file=str(model_path))
    x = np.zeros((2, len(ALL_FEATURES)), dtype=float)
    x[:, 0] = [5.0, 140.0]  # days_since_last_purchase
    reasons = explain_predictions(booster, x, ALL_FEATURES, top_k=3)
    assert len(reasons) == 2
    assert len(reasons[0]) == 3
    assert all(isinstance(r["sentence"], str) and len(r["sentence"]) > 10 for r in reasons[0])
