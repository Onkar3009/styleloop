"""Lightweight ONNX Runtime + NumPy vision inference (NO PyTorch import!)."""

from __future__ import annotations

import json
from io import BytesIO
from pathlib import Path
from typing import Any

import numpy as np
import onnxruntime as ort
from PIL import Image


def l2_normalize(vec: np.ndarray, eps: float = 1e-12) -> np.ndarray:
    """L2-normalize a 1D vector or 2D batch of vectors along the last axis."""
    arr = np.asarray(vec, dtype=np.float32)
    norms = np.linalg.norm(arr, axis=-1, keepdims=True)
    return arr / np.maximum(norms, eps)


def softmax(logits: np.ndarray) -> np.ndarray:
    shifted = logits - np.max(logits, axis=-1, keepdims=True)
    exp = np.exp(shifted)
    return exp / np.sum(exp, axis=-1, keepdims=True)


class VisionONNXService:
    """Memory-constrained ONNX Runtime inference wrapper for Render 512 MB tier."""

    def __init__(self, model_path: Path | str, meta_path: Path | str):
        self.meta: dict[str, Any] = json.loads(Path(meta_path).read_text(encoding="utf-8"))
        self.class_names: list[str] = self.meta["class_names"]
        self.image_size: int = int(self.meta["image_size"])
        self.mean = np.asarray(self.meta["mean"], dtype=np.float32).reshape(1, 3, 1, 1)
        self.std = np.asarray(self.meta["std"], dtype=np.float32).reshape(1, 3, 1, 1)

        opts = ort.SessionOptions()
        opts.intra_op_num_threads = 1
        opts.inter_op_num_threads = 1
        opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_BASIC
        self.session = ort.InferenceSession(
            str(model_path),
            sess_options=opts,
            providers=["CPUExecutionProvider"],
        )

    def preprocess(self, image_bytes_or_pil: bytes | Image.Image) -> np.ndarray:
        if isinstance(image_bytes_or_pil, (bytes, bytearray)):
            with Image.open(BytesIO(image_bytes_or_pil)) as im:
                rgb = im.convert("RGB").resize((self.image_size, self.image_size), Image.Resampling.BILINEAR)
        else:
            rgb = image_bytes_or_pil.convert("RGB").resize((self.image_size, self.image_size), Image.Resampling.BILINEAR)
        arr = np.asarray(rgb, dtype=np.float32) / 255.0  # HWC
        chw = np.transpose(arr, (2, 0, 1))[None, ...]  # 1CHW
        norm = (chw - self.mean) / self.std
        return np.ascontiguousarray(norm, dtype=np.float32)

    def predict(self, image_bytes_or_pil: bytes | Image.Image) -> dict[str, Any]:
        tensor = self.preprocess(image_bytes_or_pil)
        logits, emb = self.session.run(["logits", "embedding"], {"image": tensor})
        probs = softmax(logits[0])
        top_order = np.argsort(probs)[::-1][:3]
        emb_norm = l2_normalize(emb[0])
        return {
            "predicted_category": self.class_names[int(top_order[0])],
            "confidence": round(float(probs[int(top_order[0])]), 4),
            "top_predictions": [
                {"category": self.class_names[int(i)], "confidence": round(float(probs[int(i)]), 4)}
                for i in top_order
            ],
            "embedding": emb_norm.astype(np.float32),
        }

    @staticmethod
    def find_similar(
        query_embedding: np.ndarray,
        candidate_ids: list[str],
        candidate_matrix: np.ndarray,
        exclude_ids: set[str] | None = None,
        top_k: int = 6,
    ) -> list[tuple[str, float]]:
        """Cosine similarity search using L2-normalized embeddings in pure NumPy."""
        if len(candidate_ids) == 0 or candidate_matrix.size == 0:
            return []
        q = l2_normalize(query_embedding.reshape(1, -1))[0]
        mat = l2_normalize(candidate_matrix)
        sims = mat @ q
        order = np.argsort(sims)[::-1]
        exclude = exclude_ids or set()
        results: list[tuple[str, float]] = []
        for idx in order:
            cid = candidate_ids[int(idx)]
            if cid in exclude:
                continue
            results.append((cid, round(float(sims[int(idx)]), 4)))
            if len(results) >= top_k:
                break
        return results
