# StyleLoop — Project Summary & Progress

## Project Summary

**StyleLoop** is a full-stack ML + DL + RL fashion customer-retention web app built on a strictly **$0 stack**:
1. **ML (Churn Prediction):** Predicts which active customers will stop buying over the next 60 days using strict time-based snapshots, LightGBM + baselines (majority, recency-only, logistic regression), ablation without end-of-dataset columns, per-customer `pred_contrib=True` plain-English reasons, and revenue at risk (in revenue units).
2. **DL (Product Vision):** Fine-tuned ResNet18 (trained on Kaggle GPU, split by `product_code`) exported to ONNX with dual outputs (category logits + 512-d L2-normalized embedding). Server uses ONNX Runtime + NumPy only (**no PyTorch on server**).
3. **Recommendations:** Hybrid visual-similarity + recency-weighted popularity recommender excluding already-owned items, evaluated with HitRate@12 and MAP@12 against last-week popularity.
4. **RL (Offer Selection Simulator):** 54-state, 4-action tabular Q-learning agent inside an explicit simulator (`ml/rl/assumptions.yaml`), benchmarked against 5 baselines over 2,000 fresh episodes × 5 seeds plus −50%/+50% lift sensitivity tests.
5. **Web App:** FastAPI + SQLAlchemy (Neon PostgreSQL / SQLite local) on Render Free (Docker, ≤512 MB RAM) + React + Vite + TypeScript + Tailwind CSS + Recharts on Vercel Hobby.

## Data Honesty Status

- **Current mode:** `demo` (`synthetic_demo` fixtures — clearly labeled in API, UI, and metrics JSON).
- **Kaggle H&M training:** Ready in `notebooks/` (`01`–`05`), awaiting user's Kaggle API credentials + phone-verified GPU account to execute against the real 50,000-customer H&M sample.

## Completed Steps

- [x] **Step 0 — Environment check:** Verified Git 2.54, Python 3.12 (and 3.14), Node 24.16 / npm 11.13, Docker 29.7.2 (daemon currently stopped), `gh` 2.106 authenticated as `Onkar3009`. Free disk on `D:`: 586.8 GB.
- [x] **Step 0 — Licence & free-tier verification:** Verified H&M competition data rules (non-commercial / academic, public raw-data redistribution restricted → default to `demo` mode), Neon free Postgres, Render free web service (512 MB RAM, sleeps after 15 min idle), Vercel Hobby (non-commercial).
- [x] **Step 1 — Scaffold, repo, docs, CI:** Created public GitHub repo `https://github.com/Onkar3009/styleloop`, layout, `.gitignore`, `AGENTS.md`, `docs/PROJECT_SPEC.md`, `docs/DECISIONS.md`, `docs/DATA_LICENSE.md`, `.env.example`, `render.yaml`, `.github/workflows/ci.yml`, `pyproject.toml`.
- [x] **Step 2 — Synthetic fixtures & Kaggle notebooks:** Built `ml/data/generate_synthetic_fixtures.py` (120 articles, 60 `product_code`s, 800 customers, 8,787 transactions, 120 PNGs, seed 42) and all 5 Kaggle notebooks (`01`–`05`) + `kernel-metadata.json.example`.
- [x] **Step 3 — Churn ML pipeline:** Built strict `t_dat < T` feature engineering, temporal leakage test, majority/recency/logreg/LightGBM + no-status ablation, and `pred_contrib=True` plain-English explanations (`LightGBM full ROC-AUC=0.6126`, `ablation ROC-AUC=0.6129`).
- [x] **Step 4 — Product Vision DL pipeline:** Built `product_code`-grouped split, PyTorch ResNet18 trainer (majority `0.0833`, frozen `0.1667`, fine-tuned `0.9583`), dual-output ONNX export (`42.65 MB`, parity `1.88e-6`, L2 norm `1.0`), and PyTorch-free ONNX Runtime inference wrapper.
- [x] **Step 5 — Hybrid Recommender:** Built visual cosine similarity + recency popularity recommender (owned items excluded, val-tuned `α=1.00`, test `MAP@12=0.0643` vs 7-day popularity `0.0186`).
- [x] **Step 6 — RL Simulator & Sensitivity:** Built 54-state, 4-action MDP (`ml/rl/assumptions.yaml`), tabular Q-learning, 5 baselines (2,000 eps × 5 seeds), and −50%/+50% sensitivity tests (`Never Offer` `0.06137` beats Q-agent `0.05970` at nominal; Q-agent `0.07224` beats all at +50% by `+15.77%`).
- [x] **Step 7 — Backend & Memory Verification:** Built all 10+ FastAPI endpoints, SQLAlchemy schema, idempotent `seed.py`, upload validation (ext + ≤5 MB + Pillow decode + never saved), rate limiter, `Dockerfile`, and `backend/tests/test_api.py`. All 14 pytest tests pass, `ruff check` passes, `PyTorch_installed_in_backend=False`, live uvicorn tree WorkingSet `274.3 MB` (peak `325.1 MB`, ≤512 MB budget).
- [x] **Step 8 — Frontend:** Built all 6 responsive React/Vite/TS/Tailwind/Recharts screens (`Dashboard`, `Customers`, `CustomerDetail` + what-if sliders, `Simulator`, `ProductStudio`, `ModelReport`), cold-start banner, Demo Mode banner, and `vercel.json` SPA rewrite. `tsc -b && vite build` passed with 0 errors.
- [x] **Step 9 — Docs & Demo Script:** Wrote `README.md` (with measured numbers only + resume bullets) and `docs/DEMO_SCRIPT.md`.

## Next Steps

- [x] **Step 10 — Push everything to GitHub, verify GitHub Actions CI passes green, run secret check on git history.** *(CI run `52013995661`: both `backend-and-ml-tests` and `frontend-build` passed; secret scan clean.)*
- [x] **Step 11 — End-to-end verification through live Vite proxy (`http://127.0.0.1:5173`).** *(All 5 SPA routes + all API endpoints + PNG thumbnails + live what-if + ONNX upload passed. Note: Chrome visual walkthrough skipped because Chrome remote debugging wasn't enabled.)*
- [ ] **Step 12 — User one-time setup below:** run Kaggle `01`–`05` on real H&M 50k data, seed Neon Postgres, deploy Render + Vercel.

## Blocked / Requires User One-Time Setup

1. **Kaggle credentials (for real H&M GPU training):**
   - Create/verify Kaggle account with phone verification (needed for free GPU).
   - Accept rules at `https://www.kaggle.com/competitions/h-and-m-personalized-fashion-recommendations/rules`.
   - Save API token to `C:\Users\onkar\.kaggle\kaggle.json` (never paste in chat).
2. **Neon Postgres (hosted DB):** Create free Neon project, save pooled `DATABASE_URL` in local `.env` and Render env vars, run `python -m backend.app.seed`.
3. **Render (backend deploy):** Connect `Onkar3009/styleloop` Docker service (Free tier via `render.yaml`), set `DATABASE_URL` and `ALLOWED_ORIGIN`.
4. **Vercel (frontend deploy):** Import `Onkar3009/styleloop`, root `frontend`, set `VITE_API_URL` to Render URL, then update `ALLOWED_ORIGIN` on Render.
5. **Optional Docker Desktop check:** Start Docker Desktop to run `docker run --memory=512m` locally in addition to the already-measured `274.3 MB` uvicorn working set.
