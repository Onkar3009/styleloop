"""Hybrid recommender unit tests."""

import numpy as np

from ml.recommend.recommender import average_precision_at_k, recommend_for_customer


def test_average_precision_at_k_math():
    recs = ["a", "b", "c", "d"]
    actual = {"a", "c"}
    # hits at rank 1 (1/1) and rank 3 (2/3) -> (1 + 2/3) / 2 = 5/6
    assert abs(average_precision_at_k(recs, actual, k=4) - (5.0 / 6.0)) < 1e-9
    assert average_precision_at_k(recs, set(), k=4) == 0.0


def test_recommendations_exclude_owned_items():
    article_ids = ["p1", "p2", "p3", "p4"]
    id_to_idx = {a: i for i, a in enumerate(article_ids)}
    embs = np.array(
        [
            [1.0, 0.0],
            [0.99, 0.14],
            [0.0, 1.0],
            [-1.0, 0.0],
        ],
        dtype=np.float32,
    )
    embs /= np.linalg.norm(embs, axis=1, keepdims=True)
    pop = np.array([1.0, 0.2, 0.8, 0.1], dtype=np.float32)

    recs = recommend_for_customer(
        recent_bought_ids=["p1"],
        owned_ids={"p1", "p3"},
        article_ids=article_ids,
        id_to_idx=id_to_idx,
        embeddings=embs,
        popularity_scores=pop,
        alpha_visual=0.7,
        top_k=12,
    )
    rec_ids = [r["article_id"] for r in recs]
    assert "p1" not in rec_ids
    assert "p3" not in rec_ids
    assert rec_ids[0] == "p2"
