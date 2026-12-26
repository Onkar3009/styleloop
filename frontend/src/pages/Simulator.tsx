import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, FlaskConical, Play } from "lucide-react";
import { api } from "../api";
import type { SimulatorBenchmark, SimulatorResults } from "../types";
import { ErrorState, LoadingState } from "../components/States";

export default function Simulator() {
  const [data, setData] = useState<SimulatorResults | null>(null);
  const [customRun, setCustomRun] = useState<SimulatorBenchmark | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [params, setParams] = useState({
    gross_margin_rate: 0.45,
    lift_rec_email: 0.03,
    lift_discount_10: 0.09,
    lift_discount_20: 0.14,
    contact_cost_email: 0.001,
    contact_cost_discount: 0.002,
    fatigue_1: 0.7,
    fatigue_2plus: 0.35,
    lapsed_lift_multiplier: 0.45,
    train_episodes: 1500,
    eval_episodes: 500,
    n_seeds: 3,
  });

  const load = () => {
    setLoading(true);
    setError(null);
    api
      .simulatorResults()
      .then((res) => {
        setData(res);
        const a = res.assumptions;
        setParams((p) => ({
          ...p,
          gross_margin_rate: a.economics.gross_margin_rate,
          lift_rec_email: a.action_lift.rec_email,
          lift_discount_10: a.action_lift.discount_10,
          lift_discount_20: a.action_lift.discount_20,
          contact_cost_email: a.contact_costs.rec_email,
          contact_cost_discount: a.contact_costs.discount_10,
          fatigue_1: a.fatigue_multiplier[1],
          fatigue_2plus: a.fatigue_multiplier[2],
          lapsed_lift_multiplier: a.lapsed_lift_multiplier,
        }));
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleRun = () => {
    setRunning(true);
    setError(null);
    api
      .simulatorRun(params)
      .then((res) => setCustomRun(res.result))
      .catch((e) => setError(e.message))
      .finally(() => setRunning(false));
  };

  if (loading) return <LoadingState label="Loading RL simulation benchmarks…" />;
  if (error && !data) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  const activeRun = customRun || data.main_run;
  const chartData = Object.entries(activeRun.policies).map(([key, p]) => ({
    key,
    name: p.label,
    mean: Number(p.mean_profit.toFixed(4)),
    std: Number(p.std_profit.toFixed(4)),
  }));

  return (
    <div className="space-y-6">
      <header>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#EEF2F6] text-[#334E68] border border-[#D4DDE6] mb-2">
          <FlaskConical className="w-3.5 h-3.5" />
          SIMULATION ONLY — NO REAL OFFER/DISCOUNT LOGS
        </div>
        <h1 className="text-3xl font-serif font-bold tracking-tight">Campaign Simulator (RL)</h1>
        <p className="text-sm text-[#6E6A61] mt-1">
          54-state, 4-action tabular Q-learning agent benchmarked against 5 baseline policies. Profits are discounted{" "}
          <strong>revenue units</strong> over 12 two-week steps.
        </p>
      </header>

      <div className="card p-4 bg-[#FFFBEB] border-[#FDE68A] text-xs text-[#92400E] flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <p>{data.disclaimer}</p>
      </div>

      {error && (
        <div className="card p-3 border-[#F2C7BC] bg-[#FFF8F6] text-xs text-[#9A3C26]">{error}</div>
      )}

      {/* Main profit chart + editable assumptions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card p-5 lg:col-span-2 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-semibold text-base">
                {customRun ? "Custom Interactive Run" : "Precomputed Benchmark"} — Mean Discounted Profit
              </h2>
              <p className="text-xs text-[#6E6A61]">
                {activeRun.eval_episodes_per_seed.toLocaleString()} episodes × {activeRun.n_seeds} seed(s) · Winner:{" "}
                <strong className="text-[#1C1B18]">{activeRun.winner_label}</strong>
              </p>
            </div>
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                activeRun.agent_beats_all_baselines
                  ? "bg-[#E9F2EE] text-[#285241]"
                  : "bg-[#FCECE8] text-[#9A3C26]"
              }`}
            >
              {activeRun.agent_beats_all_baselines
                ? `Agent leads by +${activeRun.lift_vs_best_baseline_pct}%`
                : `Baseline wins (${activeRun.lift_vs_best_baseline_pct}%)`}
            </span>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -6, bottom: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#6E6A61" }} interval={0} angle={-12} textAnchor="end" />
                <YAxis tick={{ fontSize: 11, fill: "#6E6A61" }} />
                <Tooltip
                  formatter={(val: number, _name, props) => [
                    `${val.toFixed(4)} ± ${props.payload.std.toFixed(4)} rev units`,
                    "Mean Profit",
                  ]}
                  contentStyle={{ borderRadius: 10, border: "1px solid #E8E2D8", fontSize: 12 }}
                />
                <Bar dataKey="mean" radius={[6, 6, 0, 0]}>
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.key}
                      fill={
                        entry.key === activeRun.winner_key
                          ? "#3E6B58"
                          : entry.key === "q_learning"
                            ? "#334E68"
                            : "#CBD5E1"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Numeric spread table */}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-[#E8E2D8] text-[#6E6A61] uppercase tracking-wider">
                <tr>
                  <th className="py-2">Policy</th>
                  <th className="py-2 text-right">Mean Profit</th>
                  <th className="py-2 text-right">Std Spread</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EBE2]">
                {chartData.map((r) => (
                  <tr key={r.key} className={r.key === activeRun.winner_key ? "font-semibold bg-[#F3F8F5]" : ""}>
                    <td className="py-2">{r.name}</td>
                    <td className="py-2 text-right tabular-nums">{r.mean.toFixed(5)}</td>
                    <td className="py-2 text-right tabular-nums text-[#6E6A61]">± {r.std.toFixed(5)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Editable Assumptions */}
        <div className="card p-5 space-y-3">
          <h2 className="font-semibold text-base">Edit Simulator Assumptions</h2>
          <p className="text-xs text-[#6E6A61]">Defaults come from <code className="bg-[#F0EBE2] px-1 rounded">ml/rl/assumptions.yaml</code>.</p>

          <div className="space-y-2.5 text-xs">
            {[
              { key: "gross_margin_rate", label: "Gross margin rate", min: 0.1, max: 0.9, step: 0.05 },
              { key: "lift_rec_email", label: "Lift: rec email", min: 0, max: 0.25, step: 0.01 },
              { key: "lift_discount_10", label: "Lift: 10% discount", min: 0, max: 0.35, step: 0.01 },
              { key: "lift_discount_20", label: "Lift: 20% discount", min: 0, max: 0.45, step: 0.01 },
              { key: "fatigue_1", label: "Fatigue mult (1 recent offer)", min: 0.1, max: 1.0, step: 0.05 },
              { key: "fatigue_2plus", label: "Fatigue mult (2+ offers)", min: 0.05, max: 1.0, step: 0.05 },
              { key: "lapsed_lift_multiplier", label: "Lapsed recovery mult", min: 0.05, max: 1.0, step: 0.05 },
            ].map((f) => (
              <div key={f.key}>
                <div className="flex justify-between mb-0.5">
                  <span className="text-[#57534E]">{f.label}</span>
                  <span className="tabular-nums font-semibold">
                    {Number(params[f.key as keyof typeof params]).toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  value={params[f.key as keyof typeof params]}
                  onChange={(e) => setParams((p) => ({ ...p, [f.key]: Number(e.target.value) }))}
                  className="w-full accent-[#1C1B18]"
                />
              </div>
            ))}
          </div>

          <button
            onClick={handleRun}
            disabled={running}
            className="w-full mt-2 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#1C1B18] text-white text-sm font-medium hover:bg-[#33312C] disabled:opacity-50 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            {running ? "Retraining Q-Agent…" : "Run Simulation (capped)"}
          </button>
        </div>
      </div>

      {/* Sensitivity Test */}
      <div className="card p-5">
        <h2 className="font-semibold text-base">Sensitivity Analysis (−50% and +50% Assumed Lifts)</h2>
        <p className="text-xs text-[#6E6A61] mb-4">
          Retrains Q-learning from scratch under scaled lift assumptions to test whether a simple rule beats the agent.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { title: "Conservative (−50% lifts)", run: data.sensitivity.lift_minus_50pct },
            { title: "Nominal (1.0× lifts)", run: data.sensitivity.lift_nominal },
            { title: "Optimistic (+50% lifts)", run: data.sensitivity.lift_plus_50pct },
          ].map(({ title, run }) => (
            <div key={title} className="rounded-xl bg-[#FAF8F5] border border-[#E8E2D8] p-4 space-y-1.5 text-xs">
              <p className="font-semibold text-[#1C1B18]">{title}</p>
              <p className="text-[#6E6A61]">
                Winner: <strong className="text-[#1C1B18]">{run.winner_label}</strong>
              </p>
              <p className="tabular-nums">
                Q-Agent: <strong>{run.policies.q_learning.mean_profit.toFixed(5)}</strong> ± {run.policies.q_learning.std_profit.toFixed(5)}
              </p>
              <p className="tabular-nums text-[#57534E]">
                Best baseline ({run.policies[run.best_baseline_key].label}):{" "}
                {run.policies[run.best_baseline_key].mean_profit.toFixed(5)}
              </p>
              <p className={`font-semibold ${run.agent_beats_all_baselines ? "text-[#285241]" : "text-[#9A3C26]"}`}>
                {run.agent_beats_all_baselines ? "Agent wins" : "Simple baseline wins or ties"} ({run.lift_vs_best_baseline_pct >= 0 ? "+" : ""}
                {run.lift_vs_best_baseline_pct}%)
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
