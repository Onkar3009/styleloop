"""Vision split leakage tests and PyTorch-free ONNX Runtime dual-output verification."""

from pathlib import Path

import numpy as np
import pandas as pd

from ml.vision.dataset import split_by_product_code
from ml.vision.inference import VisionONNXService

FIXTURES = Path("tests/fixtures")


def test_split_by_product_code_has_zero_overlap():
    articles = pd.read_csv(FIXTURES / "synthetic_articles.csv", dtype={"article_id": str, "product_code": str})
    train_df, val_df, test_df = split_by_product_code(articles, val_frac=0.15, test_frac=0.15, seed=42)

    tr = set(train_df["product_code"])
    va = set(val_df["product_code"])
    te = set(test_df["product_code"])

    assert len(tr) > 0 and len(va) > 0 and len(te) > 0
    assert tr.isdisjoint(va)
    assert tr.isdisjoint(te)
    assert va.isdisjoint(te)
    assert len(train_df) + len(val_df) + len(test_df) == len(articles)


def test_onnx_dual_output_and_l2_normalization():
    model_path = Path("models/vision_model.onnx")
    meta_path = Path("models/vision_meta.json")
    assert model_path.exists(), "models/vision_model.onnx must exist"
    assert meta_path.exists(), "models/vision_meta.json must exist"

    svc = VisionONNXService(model_path, meta_path)
    sample_img = next((FIXTURES / "synthetic_images").glob("*.png")).read_bytes()
    out = svc.predict(sample_img)

    assert out["predicted_category"] in svc.class_names
    assert 0.0 <= out["confidence"] <= 1.0
    assert len(out["top_predictions"]) == 3
    emb = out["embedding"]
    assert emb.shape == (512,)
    assert abs(float(np.linalg.norm(emb)) - 1.0) < 1e-4

    # Cosine similarity search sanity check
    mat = np.stack([emb, -emb, emb * 0.5], axis=0)
    sims = svc.find_similar(emb, ["self", "opposite", "dup"], mat, exclude_ids={"self"}, top_k=2)
    assert sims[0][0] == "dup"
    assert sims[1][0] == "opposite"
    assert sims[0][1] > sims[1][1]
