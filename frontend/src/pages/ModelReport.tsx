import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { api } from "../api";
import type { ModelsReport } from "../types";
import { ErrorState, LoadingState } from "../components/States";

export default function ModelReport() {
  const [data, setData] = useState<ModelsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    api
      .modelsReport()
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  if (loading) return <LoadingState label="Loading model evaluation report…" />;
  if (error || !data) return <ErrorState message={error || "Failed to load report"} onRetry={load} />;

  const churnModels = data.churn?.models ? Object.entries(data.churn.models) : [];
  const calCurve = data.churn?.models?.lightgbm_full?.test?.calibration_curve || [];
  const featImp = (data.churn?.feature_importance_gain || []).slice(0, 10);
  const visionModels = data.vision?.models ? Object.entries(data.vision.models) : [];
  const recTest = data.recommender?.test ? Object.entries(data.recommender.test) : [];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-serif font-bold tracking-tight">Model Report &amp; Honest Baselines</h1>
        <p className="text-sm text-[#6E6A61] mt-1">{data.banner}</p>
      </header>

      {/* 1. Churn Models */}
      <section className="card p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-serif font-bold">1. Churn Prediction (ML — LightGBM)</h2>
            <p className="text-xs text-[#6E6A61]">
              Time-based split: Train ({data.churn?.train_snapshots?.join(", ")}) · Val ({data.churn?.val_snapshot}) · Test (
              {data.churn?.test_snapshot})
            </p>
          </div>
          {data.churn?.models?.lightgbm_full?.test?.leakage_warning ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FCECE8] text-[#9A3C26]">
              <AlertTriangle className="w-3.5 h-3.5" /> Leakage Warning (AUC &gt; 0.95)
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#E9F2EE] text-[#285241]">
              <CheckCircle2 className="w-3.5 h-3.5" /> Temporal check passed
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FAF8F5] border-b border-[#E8E2D8] text-[#6E6A61] uppercase tracking-wider">
              <tr>
                <th className="py-2.5 px-3">Model</th>
                <th className="py-2.5 px-3 text-right">ROC-AUC</th>
                <th className="py-2.5 px-3 text-right">PR-AUC</th>
                <th className="py-2.5 px-3 text-right">Top-10% Prec</th>
                <th className="py-2.5 px-3 text-right">Top-10% Rec</th>
                <th className="py-2.5 px-3 text-right">Brier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EBE2]">
              {churnModels.map(([key, m]: [string, any]) => (
                <tr key={key} className={key === "lightgbm_full" ? "font-semibold bg-[#F3F8F5]" : ""}>
                  <td className="py-2.5 px-3">{m.label}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{m.test.roc_auc.toFixed(4)}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{m.test.pr_auc.toFixed(4)}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{m.test.top10_precision.toFixed(4)}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{m.test.top10_recall.toFixed(4)}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{m.test.brier_score.toFixed(4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <h3 className="text-sm font-semibold mb-2">Calibration Curve (Test — LightGBM Full)</h3>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={calCurve} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE0" />
                  <XAxis dataKey="predicted" tick={{ fontSize: 11, fill: "#6E6A61" }} domain={[0, 1]} />
                  <YAxis tick={{ fontSize: 11, fill: "#6E6A61" }} domain={[0, 1]} />
                  <Tooltip contentStyle={{ borderRadius: 10, border: "1px solid #E8E2D8", fontSize: 12 }} />
                  <Line type="monotone" dataKey="actual" stroke="#3E6B58" strokeWidth={2.5} dot={{ r: 4 }} name="Observed Churn" />
                  <Line type="monotone" dataKey="predicted" stroke="#CBD5E1" strokeDasharray="4 4" dot={false} name="Ideal" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold mb-2">Top Feature Importances (Gain)</h3>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={featImp} layout="vertical" margin={{ top: 4, right: 16, left: 48, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE0" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 10, fill: "#6E6A61" }} />
                  <YAxis type="category" dataKey="feature" tick={{ fontSize: 10, fill: "#1C1B18" }} width={120} />
                  <Tooltip contentStyle={{ borderRadius: 10, border: "1px solid #E8E2D8", fontSize: 12 }} />
                  <Bar dataKey="gain" fill="#334E68" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <Limitations items={data.churn?.limitations || []} />
      </section>

      {/* 2. Vision Model */}
      <section className="card p-5 space-y-4">
        <div>
          <h2 className="text-xl font-serif font-bold">2. Product Image Model (DL — ResNet18 → ONNX)</h2>
          <p className="text-xs text-[#6E6A61]">
            Split strategy: <code className="bg-[#F0EBE2] px-1 rounded">{data.vision?.split_strategy}</code> · Pretrained ImageNet weights:{" "}
            <strong>{String(data.vision?.pretrained_weights)}</strong> · Chosen: <strong>{data.vision?.chosen_model}</strong>
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FAF8F5] border-b border-[#E8E2D8] text-[#6E6A61] uppercase tracking-wider">
              <tr>
                <th className="py-2.5 px-3">Model</th>
                <th className="py-2.5 px-3 text-right">Test Accuracy</th>
                <th className="py-2.5 px-3 text-right">Test Macro-F1</th>
                <th className="py-2.5 px-3 text-right">Test Samples</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EBE2]">
              {visionModels.map(([key, m]: [string, any]) => (
                <tr key={key} className={key === data.vision?.chosen_model ? "font-semibold bg-[#F3F8F5]" : ""}>
                  <td className="py-2.5 px-3">{m.label}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{m.test.accuracy.toFixed(4)}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{m.test.macro_f1.toFixed(4)}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{m.test.n_samples}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data.vision?.onnx_parity && (
          <p className="text-xs text-[#57534E] bg-[#FAF8F5] border border-[#E8E2D8] rounded-lg px-3 py-2 tabular-nums">
            ONNX parity vs PyTorch: max |Δ logits| = <strong>{data.vision.onnx_parity.max_abs_diff_logits}</strong> · max |Δ emb| ={" "}
            <strong>{data.vision.onnx_parity.max_abs_diff_embedding}</strong> · L2 norm ={" "}
            <strong>{data.vision.onnx_parity.embedding_l2_norm}</strong>
          </p>
        )}
        <Limitations items={data.vision?.limitations || []} />
      </section>

      {/* 3. Recommender */}
      <section className="card p-5 space-y-4">
        <div>
          <h2 className="text-xl font-serif font-bold">3. Hybrid Recommender (Visual + Popularity)</h2>
          <p className="text-xs text-[#6E6A61]">
            Tuned on validation ({data.recommender?.val_snapshot}) → best visual weight α ={" "}
            <strong>{data.recommender?.best_alpha_visual}</strong> · Tested on {data.recommender?.test_snapshot}
          </p>
        </div>
        <div className="p-3 rounded-lg bg-[#FAF8F5] border border-[#E8E2D8] text-xs font-medium text-[#1C1B18]">
          {data.recommender?.honest_note}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FAF8F5] border-b border-[#E8E2D8] text-[#6E6A61] uppercase tracking-wider">
              <tr>
                <th className="py-2.5 px-3">Strategy</th>
                <th className="py-2.5 px-3 text-right">HitRate@12</th>
                <th className="py-2.5 px-3 text-right">MAP@12</th>
                <th className="py-2.5 px-3 text-right">Users</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EBE2]">
              {recTest.map(([key, m]: [string, any]) => (
                <tr key={key} className={key === "hybrid_tuned" ? "font-semibold bg-[#F3F8F5]" : ""}>
                  <td className="py-2.5 px-3">{m.label}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{m.hit_rate_at_12.toFixed(4)}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{m.map_at_12.toFixed(4)}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{m.n_users}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Limitations items={data.recommender?.limitations || []} />
      </section>

      {/* 4. RL Limitations */}
      <section className="card p-5 space-y-3">
        <h2 className="text-xl font-serif font-bold">4. Offer Selection (RL Simulator)</h2>
        <p className="text-xs text-[#6E6A61]">
          Full interactive charts, editable assumptions, and −50% / +50% lift sensitivity tests live in the Campaign Simulator tab.
        </p>
        <Limitations items={data.rl?.limitations || []} />
      </section>
    </div>
  );
}

function Limitations({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="rounded-xl bg-[#FAF8F5] border border-[#E8E2D8] p-3.5 text-xs text-[#57534E] space-y-1">
      <p className="font-semibold text-[#1C1B18] flex items-center gap-1.5">
        <Info className="w-3.5 h-3.5" /> Known Limitations
      </p>
      <ul className="list-disc pl-5 space-y-0.5">
        {items.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
    </div>
  );
}
