"""product_code-grouped split helper (prevents color-variant leakage across sets)."""

from __future__ import annotations

import numpy as np
import pandas as pd

IMAGENET_MEAN = (0.485, 0.456, 0.406)
IMAGENET_STD = (0.229, 0.224, 0.225)


def split_by_product_code(
    articles: pd.DataFrame,
    val_frac: float = 0.15,
    test_frac: float = 0.15,
    seed: int = 42,
) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """Split article metadata into train/val/test strictly grouped by product_code.

    Color variants of the same garment share one product_code, so keeping each
    product_code inside exactly one split prevents visual near-duplicate leakage.
    """
    df = articles.copy()
    if "product_code" not in df.columns:
        raise ValueError("articles dataframe must contain 'product_code' column")
    if "product_group_name" not in df.columns:
        raise ValueError("articles dataframe must contain 'product_group_name' column")

    df["product_code"] = df["product_code"].astype(str)
    # One row per product_code for stratified group splitting by category
    groups = (
        df.groupby("product_code", sort=True)["product_group_name"]
        .first()
        .reset_index()
    )

    rng = np.random.default_rng(seed)
    train_codes: set[str] = set()
    val_codes: set[str] = set()
    test_codes: set[str] = set()

    for _, cat_df in groups.groupby("product_group_name", sort=True):
        codes = cat_df["product_code"].to_numpy().copy()
        rng.shuffle(codes)
        n = len(codes)
        if n >= 3:
            n_test = max(1, int(round(n * test_frac)))
            n_val = max(1, int(round(n * val_frac)))
            if n_test + n_val >= n:
                n_test = 1
                n_val = 1
        elif n == 2:
            n_test, n_val = 1, 0
        else:
            n_test, n_val = 0, 0

        test_codes.update(codes[:n_test].tolist())
        val_codes.update(codes[n_test : n_test + n_val].tolist())
        train_codes.update(codes[n_test + n_val :].tolist())

    # Assert strict disjointness
    assert train_codes.isdisjoint(val_codes), "product_code leak between train and val!"
    assert train_codes.isdisjoint(test_codes), "product_code leak between train and test!"
    assert val_codes.isdisjoint(test_codes), "product_code leak between val and test!"

    train_df = df[df["product_code"].isin(train_codes)].reset_index(drop=True)
    val_df = df[df["product_code"].isin(val_codes)].reset_index(drop=True)
    test_df = df[df["product_code"].isin(test_codes)].reset_index(drop=True)
    return train_df, val_df, test_df
