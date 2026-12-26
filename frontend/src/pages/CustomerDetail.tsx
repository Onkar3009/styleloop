import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, ArrowDownRight, SlidersHorizontal, RotateCcw } from "lucide-react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, resolveImageUrl } from "../api";
import type { CustomerDetail as CustomerDetailType, WhatIfResponse } from "../types";
import { RiskBadge } from "../components/RiskBadge";
import { RiskGauge } from "../components/RiskGauge";
import { ErrorState, LoadingState } from "../components/States";

export default function CustomerDetail() {
  const { id } = useParams();
  const [data, setData] = useState<CustomerDetailType | null>(null);
  const [whatIf, setWhatIf] = useState<WhatIfResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [scoring, setScoring] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [sliders, setSliders] = useState({
    days_since_last_purchase: 30,
    purchase_days_30d: 1,
    purchase_days_90d: 2,
    purchase_days_180d: 4,
    spend_trend_90v90: 0,
    online_share: 0.5,
    avg_60d_spend: 0.12,
    offers_lately: 0,
  });

  const load = () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    setWhatIf(null);
    api
      .customerDetail(Number(id))
      .then((d) => {
        setData(d);
        setSliders({
          days_since_last_purchase: d.features.days_since_last_purchase,
          purchase_days_30d: d.features.purchase_days_30d,
          purchase_days_90d: d.features.purchase_days_90d,
          purchase_days_180d: d.features.purchase_days_180d,
          spend_trend_90v90: d.features.spend_trend_90v90,
          online_share: d.features.online_share,
          avg_60d_spend: d.avg_60d_spend,
          offers_lately: d.features.offers_lately,
        });
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, [id]);

  const runWhatIf = () => {
    if (!id) return;
    setScoring(true);
    api
      .customerWhatIf(Number(id), sliders)
      .then(setWhatIf)
      .catch((e) => setError(e.message))
      .finally(() => setScoring(false));
  };

  const resetSliders = () => {
    if (!data) return;
    setWhatIf(null);
    setSliders({
      days_since_last_purchase: data.features.days_since_last_purchase,
      purchase_days_30d: data.features.purchase_days_30d,
      purchase_days_90d: data.features.purchase_days_90d,
      purchase_days_180d: data.features.purchase_days_180d,
      spend_trend_90v90: data.features.spend_trend_90v90,
      online_share: data.features.online_share,
      avg_60d_spend: data.avg_60d_spend,
      offers_lately: data.features.offers_lately,
    });
  };

  if (loading) return <LoadingState label="Loading customer profile…" />;
  if (error || !data) return <ErrorState message={error || "Customer not found"} onRetry={load} />;

  const activeProb = whatIf ? whatIf.new_churn_prob : data.churn_prob;
  const activeTier = whatIf ? whatIf.risk_tier : data.risk_tier;
  const activeRev = whatIf ? whatIf.revenue_at_risk : data.revenue_at_risk;
  const activeReasons = whatIf ? whatIf.reasons : data.reasons;
  const activeOffer = whatIf ? whatIf.rl_offer : data.rl_offer;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <Link to="/customers" className="inline-flex items-center gap-1 text-xs text-[#6E6A61] hover:text-[#1C1B18] mb-2">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Customers
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-serif font-bold tracking-tight">{data.display_label}</h1>
            <RiskBadge tier={activeTier} />
            {whatIf && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-[#EEF2F6] text-[#334E68] font-medium">
                What-If Preview
              </span>
            )}
          </div>
          <p className="text-xs text-[#6E6A61] mt-1">
            Snapshot {data.snapshot_date} · Fav department: {data.features.fav_department} ·{" "}
            {data.features.age ? `Age ${Math.round(data.features.age)} · ` : ""}
            Club: {data.features.club_member_status} · News: {data.features.fashion_news_frequency}
          </p>
        </div>
      </div>

      {/* Top row: Risk Gauge + Reasons + RL Offer */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card p-5 flex flex-col items-center justify-center text-center">
          <RiskGauge probability={activeProb} />
          {whatIf && (
            <p className="text-xs font-medium mt-1 text-[#334E68] tabular-nums">
              Delta vs baseline: {whatIf.delta_prob >= 0 ? "+" : ""}
              {(whatIf.delta_prob * 100).toFixed(1)} pts
            </p>
          )}
          <div className="mt-4 w-full grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg bg-[#FAF8F5] border border-[#E8E2D8] p-2.5">
              <p className="text-[#6E6A61]">Revenue at Risk</p>
              <p className="font-bold text-base tabular-nums mt-0.5">{activeRev.toFixed(3)}</p>
              <p className="text-[10px] text-[#6E6A61]">revenue units</p>
            </div>
            <div className="rounded-lg bg-[#FAF8F5] border border-[#E8E2D8] p-2.5">
              <p className="text-[#6E6A61]">Avg 60d Spend</p>
              <p className="font-bold text-base tabular-nums mt-0.5">{sliders.avg_60d_spend.toFixed(3)}</p>
              <p className="text-[10px] text-[#6E6A61]">revenue units</p>
            </div>
          </div>
        </div>

        <div className="card p-5 lg:col-span-2">
          <h2 className="font-semibold text-base">Why This Risk Score? (LightGBM Contributions)</h2>
          <p className="text-xs text-[#6E6A61] mb-4">
            Computed live via <code className="bg-[#F0EBE2] px-1 rounded">pred_contrib=True</code> in log-odds space.
          </p>
          <div className="space-y-2.5">
            {activeReasons.map((r, i) => (
              <div
                key={`${r.feature}-${i}`}
                className="flex items-start justify-between gap-3 p-3 rounded-xl bg-[#FAF8F5] border border-[#E8E2D8]"
              >
                <div className="flex items-start gap-2.5">
                  {r.direction === "risk_up" ? (
                    <ArrowUpRight className="w-4 h-4 text-[#B85C44] shrink-0 mt-0.5" />
                  ) : (
                    <ArrowDownRight className="w-4 h-4 text-[#3E6B58] shrink-0 mt-0.5" />
                  )}
                  <p className="text-sm text-[#1C1B18]">{r.sentence}</p>
                </div>
                <span
                  className={`text-xs font-mono font-semibold shrink-0 px-2 py-0.5 rounded ${
                    r.direction === "risk_up" ? "bg-[#FCECE8] text-[#9A3C26]" : "bg-[#E9F2EE] text-[#285241]"
                  }`}
                >
                  {r.impact >= 0 ? "+" : ""}
                  {r.impact.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* What-If Sliders + RL Offer Q-Values */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#334E68]" />
              <h2 className="font-semibold text-base">Live What-If Rescoring</h2>
            </div>
            <button
              onClick={resetSliders}
              className="text-xs inline-flex items-center gap-1 text-[#6E6A61] hover:text-[#1C1B18] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>

          <div className="space-y-3 text-xs">
            <Slider
              label="Days since last purchase"
              value={sliders.days_since_last_purchase}
              min={1}
              max={180}
              step={1}
              display={`${Math.round(sliders.days_since_last_purchase)}d`}
              onChange={(v) => setSliders((s) => ({ ...s, days_since_last_purchase: v }))}
            />
            <Slider
              label="Purchase days (last 30d)"
              value={sliders.purchase_days_30d}
              min={0}
              max={15}
              step={1}
              display={`${Math.round(sliders.purchase_days_30d)}`}
              onChange={(v) => setSliders((s) => ({ ...s, purchase_days_30d: v }))}
            />
            <Slider
              label="Purchase days (last 90d)"
              value={sliders.purchase_days_90d}
              min={0}
              max={30}
              step={1}
              display={`${Math.round(sliders.purchase_days_90d)}`}
              onChange={(v) => setSliders((s) => ({ ...s, purchase_days_90d: v }))}
            />
            <Slider
              label="Spend trend (last 90d vs prior 90d)"
              value={sliders.spend_trend_90v90}
              min={-1}
              max={2}
              step={0.05}
              display={`${Math.round(sliders.spend_trend_90v90 * 100)}%`}
              onChange={(v) => setSliders((s) => ({ ...s, spend_trend_90v90: v }))}
            />
            <Slider
              label="Online purchase share"
              value={sliders.online_share}
              min={0}
              max={1}
              step={0.05}
              display={`${Math.round(sliders.online_share * 100)}%`}
              onChange={(v) => setSliders((s) => ({ ...s, online_share: v }))}
            />
            <Slider
              label="Recent offers received (fatigue state)"
              value={sliders.offers_lately}
              min={0}
              max={2}
              step={1}
              display={sliders.offers_lately === 2 ? "2+" : String(sliders.offers_lately)}
              onChange={(v) => setSliders((s) => ({ ...s, offers_lately: Math.round(v) }))}
            />
          </div>

          <button
            onClick={runWhatIf}
            disabled={scoring}
            className="w-full py-2.5 rounded-xl bg-[#1C1B18] text-white text-sm font-medium hover:bg-[#33312C] disabled:opacity-50 cursor-pointer"
          >
            {scoring ? "Rescoring live model…" : "Rescore with Live LightGBM Model"}
          </button>
        </div>

        <div className="card p-5 flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h2 className="font-semibold text-base">
                RL Suggested Offer{" "}
                <span className="ml-1.5 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#EEF2F6] text-[#334E68] border border-[#D4DDE6]">
                  Simulation
                </span>
              </h2>
              <p className="text-xs text-[#6E6A61] mt-1">
                State #{activeOffer.state_id}: risk=<strong>{activeOffer.state_description.churn_risk}</strong>, recency=
                <strong>{activeOffer.state_description.recency}</strong>, offers=
                <strong>{activeOffer.state_description.offers_lately}</strong>, value=
                <strong>{activeOffer.state_description.value_tier}</strong>
              </p>
            </div>
            <span className="px-3 py-1.5 rounded-xl bg-[#3E6B58] text-white text-xs font-semibold shrink-0">
              {activeOffer.recommended_label}
            </span>
          </div>

          <div className="h-52 w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activeOffer.actions} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#6E6A61" }} />
                <YAxis tick={{ fontSize: 11, fill: "#6E6A61" }} />
                <Tooltip contentStyle={{ borderRadius: 10, border: "1px solid #E8E2D8", fontSize: 12 }} />
                <Bar dataKey="q_value" radius={[6, 6, 0, 0]}>
                  {activeOffer.actions.map((a) => (
                    <Cell key={a.action} fill={a.is_recommended ? "#3E6B58" : "#CBD5E1"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[11px] text-[#6E6A61] mt-3">{activeOffer.note}</p>
        </div>
      </div>

      {/* Hybrid Recommendations */}
      <div className="card p-5">
        <h2 className="font-semibold text-base">Recommended Products (Visual Similarity + Recent Popularity)</h2>
        <p className="text-xs text-[#6E6A61] mb-4">Excludes items already bought before the snapshot date.</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {data.recommendations.map((p) => (
            <div key={p.article_id} className="rounded-xl border border-[#E8E2D8] overflow-hidden bg-[#FAF8F5]">
              <img
                src={resolveImageUrl(p.image_url)}
                alt={p.prod_name}
                className="w-full aspect-square object-cover bg-[#F5F2EC]"
              />
              <div className="p-2.5">
                <p className="text-xs font-semibold truncate">{p.prod_name}</p>
                <p className="text-[11px] text-[#6E6A61]">{p.product_group_name}</p>
                <div className="flex justify-between text-[10px] text-[#57534E] mt-1.5 tabular-nums">
                  <span>vis {p.visual_score?.toFixed(2)}</span>
                  <span>pop {p.popularity_score?.toFixed(2)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Purchase History */}
      <div className="card p-5">
        <h2 className="font-semibold text-base mb-4">Recent Purchase History (before {data.snapshot_date})</h2>
        {data.purchases.length === 0 ? (
          <p className="text-sm text-[#6E6A61]">No purchases recorded.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            {data.purchases.slice(0, 12).map((pu, idx) => (
              <div key={`${pu.product.article_id}-${pu.t_dat}-${idx}`} className="rounded-xl border border-[#E8E2D8] overflow-hidden bg-white">
                <img
                  src={resolveImageUrl(pu.product.image_url)}
                  alt={pu.product.prod_name}
                  className="w-full aspect-square object-cover bg-[#F5F2EC]"
                />
                <div className="p-2 text-[11px]">
                  <p className="font-medium truncate">{pu.product.prod_name}</p>
                  <p className="text-[#6E6A61] tabular-nums">{pu.t_dat}</p>
                  <p className="text-[#57534E] tabular-nums">
                    {pu.price.toFixed(3)} u · {pu.sales_channel_id === 2 ? "Online" : "Store"}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (val: number) => void;
}) {
  return (
    <div>
      <div className="flex justify-between mb-1">
        <span className="text-[#57534E] font-medium">{label}</span>
        <span className="font-semibold tabular-nums text-[#1C1B18]">{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#1C1B18]"
      />
    </div>
  );
}
