"""PyTorch ResNet18 training + dual-output ONNX export (TRAINING ONLY — never imported on server)."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from PIL import Image
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score

from ml.vision.dataset import IMAGENET_MEAN, IMAGENET_STD, split_by_product_code


def _build_resnet_dual(num_classes: int, pretrained: bool = True):
    """Build ResNet18 wrapper returning (logits [B, C], l2_normalized_embedding [B, 512])."""
    import torch
    import torch.nn as nn
    import torch.nn.functional as F
    from torchvision.models import ResNet18_Weights, resnet18

    weights = ResNet18_Weights.DEFAULT if pretrained else None
    backbone = resnet18(weights=weights)

    class ResNetDualOutput(nn.Module):
        def __init__(self, base: nn.Module, n_classes: int):
            super().__init__()
            self.features = nn.Sequential(*list(base.children())[:-1])
            self.classifier = nn.Linear(512, n_classes)

        def forward(self, x: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
            emb = self.features(x).flatten(1)
            emb_norm = F.normalize(emb, p=2, dim=1)
            logits = self.classifier(emb)
            return logits, emb_norm

    return ResNetDualOutput(backbone, num_classes)


def _eval_model(model, loader, device, class_names: list[str]) -> dict[str, Any]:
    import torch

    model.eval()
    y_true, y_pred = [], []
    with torch.no_grad():
        for imgs, labels in loader:
            imgs = imgs.to(device)
            logits, _ = model(imgs)
            preds = logits.argmax(dim=1).cpu().numpy()
            y_pred.extend(preds.tolist())
            y_true.extend(labels.numpy().tolist())

    acc = float(accuracy_score(y_true, y_pred))
    macro_f1 = float(f1_score(y_true, y_pred, average="macro", zero_division=0))
    cm = confusion_matrix(y_true, y_pred, labels=list(range(len(class_names)))).tolist()
    return {
        "accuracy": round(acc, 4),
        "macro_f1": round(macro_f1, 4),
        "confusion_matrix": cm,
        "n_samples": int(len(y_true)),
    }


def _train_epochs(model, train_loader, val_loader, device, epochs: int, lr: float, weight_decay: float = 1e-4):
    import torch
    import torch.nn as nn

    params = [p for p in model.parameters() if p.requires_grad]
    optimizer = torch.optim.AdamW(params, lr=lr, weight_decay=weight_decay)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=max(1, epochs))
    criterion = nn.CrossEntropyLoss()

    best_f1 = -1.0
    best_state = None
    history = []

    for ep in range(1, epochs + 1):
        model.train()
        total_loss = 0.0
        n_batches = 0
        for imgs, labels in train_loader:
            imgs = imgs.to(device)
            labels = labels.to(device)
            optimizer.zero_grad()
            logits, _ = model(imgs)
            loss = criterion(logits, labels)
            loss.backward()
            optimizer.step()
            total_loss += float(loss.item())
            n_batches += 1
        scheduler.step()

        # Quick val accuracy/F1
        model.eval()
        vt, vp = [], []
        with torch.no_grad():
            for imgs, labels in val_loader:
                logits, _ = model(imgs.to(device))
                vp.extend(logits.argmax(dim=1).cpu().numpy().tolist())
                vt.extend(labels.numpy().tolist())
        vf1 = float(f1_score(vt, vp, average="macro", zero_division=0))
        vacc = float(accuracy_score(vt, vp))
        history.append({"epoch": ep, "loss": round(total_loss / max(1, n_batches), 4), "val_acc": round(vacc, 4), "val_macro_f1": round(vf1, 4)})
        if vf1 >= best_f1:
            best_f1 = vf1
            best_state = {k: v.detach().cpu().clone() for k, v in model.state_dict().items()}

    if best_state is not None:
        model.load_state_dict(best_state)
    return history


def train_and_export_vision(
    articles: pd.DataFrame,
    images_root: Path | str,
    models_dir: Path | str = "models",
    image_size: int = 128,
    epochs_frozen: int = 3,
    epochs_finetune: int = 5,
    batch_size: int = 32,
    pretrained: bool = True,
    data_source: str = "synthetic_demo",
    seed: int = 42,
) -> dict[str, Any]:
    """Train majority, frozen-head ResNet18, and fine-tuned ResNet18; export ONNX + parity check."""
    import onnxruntime as ort
    import torch
    from torch.utils.data import DataLoader, Dataset
    from torchvision import transforms

    torch.manual_seed(seed)
    np.random.seed(seed)

    img_root = Path(images_root)
    out = Path(models_dir)
    out.mkdir(parents=True, exist_ok=True)

    # Filter to existing image paths
    df = articles.copy()
    df["full_path"] = df["image_relpath"].apply(lambda p: str(img_root / p))
    df = df[df["full_path"].apply(lambda p: Path(p).exists())].reset_index(drop=True)
    class_names = sorted(df["product_group_name"].astype(str).unique().tolist())
    class_to_idx = {c: i for i, c in enumerate(class_names)}

    train_df, val_df, test_df = split_by_product_code(df, val_frac=0.15, test_frac=0.15, seed=seed)

    train_tf = transforms.Compose(
        [
            transforms.Resize((image_size, image_size)),
            transforms.RandomHorizontalFlip(p=0.5),
            transforms.ColorJitter(brightness=0.12, contrast=0.12, saturation=0.10),
            transforms.ToTensor(),
            transforms.Normalize(IMAGENET_MEAN, IMAGENET_STD),
        ]
    )
    eval_tf = transforms.Compose(
        [
            transforms.Resize((image_size, image_size)),
            transforms.ToTensor(),
            transforms.Normalize(IMAGENET_MEAN, IMAGENET_STD),
        ]
    )

    class GarmentDS(Dataset):
        def __init__(self, frame: pd.DataFrame, tf):
            self.paths = frame["full_path"].tolist()
            self.labels = [class_to_idx[str(c)] for c in frame["product_group_name"].tolist()]
            self.tf = tf

        def __len__(self) -> int:
            return len(self.paths)

        def __getitem__(self, idx: int):
            with Image.open(self.paths[idx]) as im:
                im = im.convert("RGB")
                return self.tf(im), self.labels[idx]

    train_loader = DataLoader(GarmentDS(train_df, train_tf), batch_size=batch_size, shuffle=True)
    val_loader = DataLoader(GarmentDS(val_df, eval_tf), batch_size=batch_size, shuffle=False)
    test_loader = DataLoader(GarmentDS(test_df, eval_tf), batch_size=batch_size, shuffle=False)

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    # 1. Majority-class baseline
    maj_class = str(train_df["product_group_name"].value_counts().index[0])
    maj_idx = class_to_idx[maj_class]
    y_test_true = [class_to_idx[str(c)] for c in test_df["product_group_name"].tolist()]
    y_test_maj = [maj_idx] * len(y_test_true)
    maj_metrics = {
        "accuracy": round(float(accuracy_score(y_test_true, y_test_maj)), 4),
        "macro_f1": round(float(f1_score(y_test_true, y_test_maj, average="macro", zero_division=0)), 4),
        "n_samples": int(len(y_test_true)),
    }

    # 2. Frozen ResNet18 backbone + new linear head
    frozen_model = _build_resnet_dual(len(class_names), pretrained=pretrained).to(device)
    for p in frozen_model.features.parameters():
        p.requires_grad = False
    frozen_hist = _train_epochs(frozen_model, train_loader, val_loader, device, epochs=epochs_frozen, lr=1e-3)
    frozen_test = _eval_model(frozen_model, test_loader, device, class_names)

    # 3. Fine-tuned ResNet18 (unfreeze all layers, lower LR on backbone)
    ft_model = _build_resnet_dual(len(class_names), pretrained=pretrained).to(device)
    ft_model.load_state_dict(frozen_model.state_dict())
    for p in ft_model.parameters():
        p.requires_grad = True
    ft_hist = _train_epochs(ft_model, train_loader, val_loader, device, epochs=epochs_finetune, lr=3e-4)
    ft_test = _eval_model(ft_model, test_loader, device, class_names)

    # Pick better of frozen vs fine-tuned by validation macro-F1
    best_val_frozen = max((h["val_macro_f1"] for h in frozen_hist), default=0.0)
    best_val_ft = max((h["val_macro_f1"] for h in ft_hist), default=0.0)
    chosen_name = "finetuned_resnet18" if best_val_ft >= best_val_frozen else "frozen_resnet18"
    chosen = ft_model if chosen_name == "finetuned_resnet18" else frozen_model
    chosen.eval().cpu()

    # Export to ONNX with two outputs: logits and 512-d L2-normalized embedding
    onnx_path = out / "vision_model.onnx"
    dummy = torch.randn(1, 3, image_size, image_size)
    export_kwargs: dict[str, Any] = {
        "input_names": ["image"],
        "output_names": ["logits", "embedding"],
        "dynamic_axes": {"image": {0: "batch"}, "logits": {0: "batch"}, "embedding": {0: "batch"}},
        "opset_version": 17,
    }
    try:
        torch.onnx.export(chosen, dummy, str(onnx_path), dynamo=False, **export_kwargs)
    except TypeError:
        torch.onnx.export(chosen, dummy, str(onnx_path), **export_kwargs)

    # Verify ONNX matches PyTorch outputs numerically
    with torch.no_grad():
        pt_logits, pt_emb = chosen(dummy)
        pt_logits_np = pt_logits.numpy()
        pt_emb_np = pt_emb.numpy()

    sess_opts = ort.SessionOptions()
    sess_opts.intra_op_num_threads = 1
    sess = ort.InferenceSession(str(onnx_path), sess_options=sess_opts, providers=["CPUExecutionProvider"])
    ort_logits, ort_emb = sess.run(["logits", "embedding"], {"image": dummy.numpy()})

    max_diff_logits = float(np.max(np.abs(pt_logits_np - ort_logits)))
    max_diff_emb = float(np.max(np.abs(pt_emb_np - ort_emb)))
    emb_norm = float(np.linalg.norm(ort_emb[0]))
    assert max_diff_logits < 1e-3, f"ONNX logits parity failed: {max_diff_logits}"
    assert max_diff_emb < 1e-3, f"ONNX embedding parity failed: {max_diff_emb}"
    assert abs(emb_norm - 1.0) < 1e-3, f"Embedding not L2 normalized: norm={emb_norm}"

    meta = {
        "data_source": data_source,
        "architecture": "ResNet18 (dual-output: logits + 512-d L2-normalized embedding)",
        "pretrained_weights": pretrained,
        "chosen_model": chosen_name,
        "split_strategy": "grouped_by_product_code",
        "class_names": class_names,
        "image_size": image_size,
        "mean": list(IMAGENET_MEAN),
        "std": list(IMAGENET_STD),
        "embedding_dim": 512,
        "splits": {
            "train_articles": int(len(train_df)),
            "val_articles": int(len(val_df)),
            "test_articles": int(len(test_df)),
            "train_product_codes": int(train_df["product_code"].nunique()),
            "val_product_codes": int(val_df["product_code"].nunique()),
            "test_product_codes": int(test_df["product_code"].nunique()),
        },
        "onnx_parity": {
            "max_abs_diff_logits": round(max_diff_logits, 8),
            "max_abs_diff_embedding": round(max_diff_emb, 8),
            "embedding_l2_norm": round(emb_norm, 6),
            "passed": True,
        },
        "models": {
            "majority_baseline": {"label": f"Majority ({maj_class})", "test": maj_metrics},
            "frozen_resnet18": {"label": "ResNet18 (Frozen Backbone + Head)", "history": frozen_hist, "test": frozen_test},
            "finetuned_resnet18": {"label": "ResNet18 (Fine-Tuned)", "history": ft_hist, "test": ft_test},
        },
        "limitations": [
            "Real-world phone photos with cluttered backgrounds and uneven lighting perform worse than studio catalogue photos.",
            "Visual similarity relies on frozen 512-d embeddings; fine-grained fabric texture or fit is not captured.",
            "Splitting by product_code prevents color-variant leakage between train/val/test.",
        ],
    }
    (out / "vision_meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    return meta
