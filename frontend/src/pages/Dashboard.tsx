import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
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
import { ArrowRight, ShieldAlert, TrendingDown, Users, Sparkles } from "lucide-react";
import { api } from "../api";
import type { DashboardSummary } from "../types";
import { EmptyState, ErrorState, LoadingState } from "../components/States";

const FEATURE_LABELS: Record<string, string> = {
  days_since_last_purchase: "Days since last purchase",
  purchase_days_30d: "Few orders in last 30d",
  purchase_days_90d: "Few orders in last 90d",
  purchase_days_180d: "Few orders in last 180d",
  spend_trend_90v90: "Declining spend trend",
  avg_gap_days: "Long gap between orders",
  total_spend: "Lifetime spend",
  avg_spend: "Average item price",
  items_bought: "Total items bought",
  days_since_first_purchase: "Short tenure",
  online_share: "Channel mix (online share)",
  unique_categories: "Low category variety",
  fav_department_code: "Favourite department",
  age: "Age segment",
  club_status_code: "Club status*",
  news_freq_code: "News frequency*",
};

export default function Dashboard() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    setError(null);
    api
      .dashboard()
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  if (loading) return <LoadingState label="Loading retention dashboard…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data || data.total_customers === 0) {
    return (
      <EmptyState
        title="No customers seeded yet"
        detail="Run `python -m backend.app.seed` to populate customer cohorts, scores, and recommendations."
      />
    );
  }

  const highShare = Math.round((data.high_risk_count / data.total_customers) * 100);

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold tracking-tight">Retention Overview</h1>
          <p className="text-sm text-[#6E6A61] mt-1">
            Snapshot date <span className="font-medium text-[#1C1B18]">{data.snapshot_date}</span> · Source:{" "}
            <code className="text-xs bg-[#F0EBE2] px-1.5 py-0.5 rounded">{data.data_source}</code>
          </p>
        </div>
        <Link
          to="/customers"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1C1B18] text-white text-sm font-medium hover:bg-[#33312C] transition-colors self-start"
        >
          Inspect Customers
          <ArrowRight className="w-4 h-4" />
        </Link>
      </header>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-5">
          <div className="flex items-center justify-between text-[#6E6A61] text-xs font-medium uppercase tracking-wider">
            <span>Active Cohort</span>
            <Users className="w-4 h-4" />
          </div>
          <p className="text-3xl font-bold tabular-nums mt-2">{data.total_customers.toLocaleString()}</p>
          <p className="text-xs text-[#6E6A61] mt-1">Bought in 180d before snapshot</p>
        </div>

        <div className="card p-5 border-[#F2C7BC]">
          <div className="flex items-center justify-between text-[#9A3C26] text-xs font-medium uppercase tracking-wider">
            <span>High Risk (≥65%)</span>
            <ShieldAlert className="w-4 h-4" />
          </div>
          <p className="text-3xl font-bold tabular-nums mt-2 text-[#9A3C26]">
            {data.high_risk_count.toLocaleString()}
          </p>
          <p className="text-xs text-[#6E6A61] mt-1">{highShare}% of active customers</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between text-[#6E6A61] text-xs font-medium uppercase tracking-wider">
            <span>Revenue at Risk</span>
            <TrendingDown className="w-4 h-4 text-[#B85C44]" />
          </div>
          <p className="text-3xl font-bold tabular-nums mt-2">{data.total_revenue_at_risk.toFixed(2)}</p>
          <p className="text-xs text-[#6E6A61] mt-1">Scaled revenue units (Σ P × 60d spend)</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between text-[#6E6A61] text-xs font-medium uppercase tracking-wider">
            <span>Avg Churn Risk</span>
            <Sparkles className="w-4 h-4 text-[#334E68]" />
          </div>
          <p className="text-3xl font-bold tabular-nums mt-2">{Math.round(data.avg_churn_prob * 100)}%</p>
          <p className="text-xs text-[#6E6A61] mt-1">
            {data.medium_risk_count} medium · {data.low_risk_count} low risk
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card p-5 lg:col-span-2">
          <h2 className="font-semibold text-base">Churn Risk Distribution</h2>
          <p className="text-xs text-[#6E6A61] mb-4">Count of customers by predicted 60-day churn probability</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.risk_histogram} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE0" vertical={false} />
                <XAxis dataKey="range" tick={{ fontSize: 11, fill: "#6E6A61" }} />
                <YAxis tick={{ fontSize: 11, fill: "#6E6A61" }} />
                <Tooltip
                  contentStyle={{ borderRadius: 10, border: "1px solid #E8E2D8", fontSize: 12 }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {data.risk_histogram.map((_, idx) => (
                    <Cell
                      key={idx}
                      fill={idx >= 7 ? "#B85C44" : idx >= 4 ? "#C78D2E" : "#3E6B58"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5 flex flex-col">
          <h2 className="font-semibold text-base">Top Risk-Increasing Reasons</h2>
          <p className="text-xs text-[#6E6A61] mb-4">Most frequent LightGBM pred_contrib drivers</p>
          <div className="space-y-3 flex-1">
            {data.top_reasons.map((r) => (
              <div key={r.feature} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-[#1C1B18]">{FEATURE_LABELS[r.feature] || r.feature}</span>
                  <span className="tabular-nums text-[#6E6A61]">{Math.round(r.share * 100)}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#F0EBE2] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#B85C44]"
                    style={{ width: `${Math.min(100, Math.round(r.share * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-[#6E6A61] mt-4">
            *Club status &amp; news frequency may reflect end-of-dataset state; see ablation in{" "}
            <Link to="/models" className="underline text-[#1C1B18]">Model Report</Link>.
          </p>
        </div>
      </div>

      {/* RL Offer Action Mix */}
      <div className="card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-semibold text-base">
              Suggested Retention Offers{" "}
              <span className="ml-2 text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#EEF2F6] text-[#334E68] border border-[#D4DDE6]">
                Simulation
              </span>
            </h2>
            <p className="text-xs text-[#6E6A61] mt-0.5">
              Distribution of tabular Q-learning offers across the current customer cohort (based on simulator assumptions).
            </p>
          </div>
          <Link to="/simulator" className="text-xs font-medium underline text-[#1C1B18]">
            Open Campaign Simulator →
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {data.recommended_actions_split.map((a) => (
            <div key={a.action} className="rounded-xl bg-[#FAF8F5] border border-[#E8E2D8] p-3.5">
              <p className="text-xs text-[#6E6A61]">{a.label}</p>
              <p className="text-2xl font-bold tabular-nums mt-1">{a.count}</p>
              <p className="text-[11px] text-[#6E6A61]">
                {Math.round((a.count / data.total_customers) * 100)}% of cohort
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
