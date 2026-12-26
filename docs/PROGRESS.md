# StyleLoop — Project Summary & Progress

## Project Summary

**StyleLoop** is a full-stack ML + DL + RL fashion customer-retention web app built on a strictly **$0 stack**:
1. **ML (Churn Prediction):** Predicts which active customers will stop buying over the next 60 days using strict time-based snapshots, LightGBM + baselines (majority, recency-only, logistic regression), ablation without end-of-dataset columns, per-customer `pred_contrib=True` plain-English reasons, and revenue at risk (in revenue units).
2. **DL (Product Vision):** Fine-tuned ResNet18 (trained on Kaggle GPU, split by `product_code`) exported to ONNX with dual outputs (category logits + 512-d L2-normalized embedding). Server uses ONNX Runtime + NumPy only (**no PyTorch on server**).
3. **Recommendations:** Hybrid visual-similarity + recency-weighted popularity recommender excluding already-owned items, evaluated with HitRate@12 and MAP@12 against last-week popularity.
4. **RL (Offer Selection Simulator):** 54-state, 4-action tabular Q-learning agent inside an explicit simulator (assumptions in `ml/rl/assumptions.yaml`), benchmarked against 5 baselines over 2,000 fresh episodes × 5 seeds plus −50%/+50% lift sensitivity tests.
5. **Web App:** FastAPI + SQLAlchemy (Neon PostgreSQL / SQLite local) on Render Free (Docker, ≤512 MB RAM) + React + Vite + TypeScript + Tailwind CSS + Recharts on Vercel Hobby.

## Data Honesty Status

- **Current mode:** `demo` (`synthetic_demo` fixtures — clearly labeled in API, UI, and metrics JSON).
- **Kaggle H&M training:** Ready in `notebooks/` (`01`–`05`), awaiting user's Kaggle API credentials + phone-verified GPU account to execute against the real 50,000-customer H&M sample.

## Completed Steps

- [x] **Step 0 — Environment check:** Verified Git 2.54, Python 3.12 (and 3.14), Node 24.16 / npm 11.13, Docker 29.7.2, `gh` 2.106 authenticated as `Onkar3009`. Free disk on `D:`: 586.8 GB.
- [x] **Step 0 — Licence & free-tier verification:** Verified H&M competition data rules (non-commercial / academic, public raw-data redistribution restricted → default to `demo` mode), Neon free Postgres (no card, 1 GB, scale-to-zero), Render free web service (512 MB RAM, sleeps after 15 min idle), Vercel Hobby (non-commercial personal use).
- [x] **Step 1 — Scaffold, rules, docs, CI:** Created folder layout, `.gitignore`, `AGENTS.md`, `docs/PROJECT_SPEC.md`, `docs/DECISIONS.md`, `docs/DATA_LICENSE.md`, `.env.example`, `render.yaml`, `.github/workflows/ci.yml`.

## Next Steps

- [ ] **Step 1b:** Initialize git repo, create public GitHub repo `Onkar3009/styleloop`, push initial commit.
- [ ] **Step 2:** Build synthetic fixture generator (`ml/data/generate_synthetic_fixtures.py`) + Kaggle `01_data_prep.ipynb`.
- [ ] **Step 3:** Build churn feature pipeline, leakage test, 4 models + ablation, `pred_contrib=True` explanations (`ml/churn/`).
- [ ] **Step 4:** Build vision pipeline (`ml/vision/`: `dataset.py`, `train.py` PyTorch ResNet18 + ONNX export, `inference.py` ONNX Runtime), test parity & L2 norm.
- [ ] **Step 5:** Build hybrid recommender (`ml/recommend/recommender.py`) + validation weight tuning + HitRate@12 & MAP@12.
- [ ] **Step 6:** Build RL simulator, assumptions YAML, Q-learning agent, 5 baselines, sensitivity tests (`ml/rl/`).
- [ ] **Step 7:** Write all 5 Kaggle notebooks (`01`–`05`) + `kernel-metadata.json.example`.
- [ ] **Step 8:** Run full synthetic demo pipeline (`ml/run_demo_pipeline.py`) to produce real executed artifacts in `models/` (honestly tagged `synthetic_demo`).
- [ ] **Step 9:** Build FastAPI backend (`backend/`), DB schema, seed script, rate limiter, tests, Dockerfile, measure memory <512 MB.
- [ ] **Step 10:** Build React + Vite + TS + Tailwind + Recharts frontend (`frontend/`), all 6 screens, cold-start banner, demo badge, SPA rewrite.
- [ ] **Step 11:** Verify tests, lint, frontend build, Docker/memory check, secret scan, push to GitHub, verify CI green.
- [ ] **Step 12:** Finish README, demo video script, resume bullets (measured numbers only), final self-review report.

## Blocked / Requires User One-Time Setup

1. **Kaggle credentials (for real H&M GPU training):**
   - Create/verify Kaggle account with phone verification (needed for free GPU).
   - Accept the rules at `https://www.kaggle.com/competitions/h-and-m-personalized-fashion-recommendations/rules`.
   - Create API token (`kaggle.json`) and save to `C:\Users\onkar\.kaggle\kaggle.json` (never paste in chat).
2. **Neon Postgres (for hosted DB):** Create free Neon project, copy pooled `DATABASE_URL` into local `.env` and Render env vars.
3. **Render (backend deploy):** Connect `Onkar3009/styleloop` Docker service (Free tier), set `DATABASE_URL` and `ALLOWED_ORIGIN`.
4. **Vercel (frontend deploy):** Import `Onkar3009/styleloop`, root `frontend`, set `VITE_API_URL`.
