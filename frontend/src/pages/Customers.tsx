import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpDown, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { api } from "../api";
import type { CustomersPage } from "../types";
import { RiskBadge } from "../components/RiskBadge";
import { EmptyState, ErrorState, LoadingState } from "../components/States";

export default function Customers() {
  const [data, setData] = useState<CustomersPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [riskTier, setRiskTier] = useState<string>("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sortBy, setSortBy] = useState("churn_prob");
  const [order, setOrder] = useState<"asc" | "desc">("desc");

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(t);
  }, [search]);

  const load = () => {
    setLoading(true);
    setError(null);
    api
      .customers({
        page,
        page_size: 15,
        risk_tier: riskTier || undefined,
        search: debouncedSearch || undefined,
        sort_by: sortBy,
        order,
      })
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, [page, riskTier, debouncedSearch, sortBy, order]);

  const toggleSort = (col: string) => {
    if (sortBy === col) setOrder((o) => (o === "desc" ? "asc" : "desc"));
    else {
      setSortBy(col);
      setOrder("desc");
    }
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-3xl font-serif font-bold tracking-tight">Customers</h1>
        <p className="text-sm text-[#6E6A61] mt-1">
          Search, filter by churn risk, and open any profile for LightGBM explanations, what-if sliders, recommendations, and RL offers.
        </p>
      </header>

      <div className="card p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#6E6A61] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by label (#1042) or department…"
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#E8E2D8] bg-[#FAF8F5] text-sm focus:outline-none focus:ring-2 focus:ring-[#1C1B18]/15"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { val: "", label: "All tiers" },
            { val: "high", label: "High" },
            { val: "medium", label: "Medium" },
            { val: "low", label: "Low" },
          ].map((opt) => (
            <button
              key={opt.val}
              onClick={() => {
                setRiskTier(opt.val);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                riskTier === opt.val
                  ? "bg-[#1C1B18] text-white border-[#1C1B18]"
                  : "bg-white text-[#57534E] border-[#E8E2D8] hover:bg-[#F3EFE8]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading customers…" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState title="No matching customers" detail="Try clearing your search or switching the risk filter." />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FAF8F5] border-b border-[#E8E2D8] text-xs uppercase tracking-wider text-[#6E6A61]">
                <tr>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Fav Dept</th>
                  <th className="py-3 px-4">
                    <button onClick={() => toggleSort("churn_prob")} className="inline-flex items-center gap-1 cursor-pointer hover:text-[#1C1B18]">
                      Risk <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4">
                    <button onClick={() => toggleSort("revenue_at_risk")} className="inline-flex items-center gap-1 cursor-pointer hover:text-[#1C1B18]">
                      Rev at Risk <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4">
                    <button onClick={() => toggleSort("days_since_last_purchase")} className="inline-flex items-center gap-1 cursor-pointer hover:text-[#1C1B18]">
                      Recency <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4">Suggested Offer (Sim)</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EBE2]">
                {data.items.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FAF8F5]/80 transition-colors">
                    <td className="py-3 px-4 font-medium text-[#1C1B18] whitespace-nowrap">
                      {c.display_label}
                      {c.age ? <span className="text-xs text-[#6E6A61] ml-1.5">· age {Math.round(c.age)}</span> : null}
                    </td>
                    <td className="py-3 px-4 text-[#57534E] whitespace-nowrap">{c.fav_department}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold tabular-nums">{Math.round(c.churn_prob * 100)}%</span>
                        <RiskBadge tier={c.risk_tier} />
                      </div>
                    </td>
                    <td className="py-3 px-4 tabular-nums text-[#1C1B18] whitespace-nowrap">
                      {c.revenue_at_risk.toFixed(3)} <span className="text-[11px] text-[#6E6A61]">u</span>
                    </td>
                    <td className="py-3 px-4 tabular-nums text-[#57534E] whitespace-nowrap">
                      {Math.round(c.days_since_last_purchase)}d ago
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="text-xs px-2 py-0.5 rounded-md bg-[#EEF2F6] text-[#334E68] font-medium">
                        {c.recommended_action_label}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <Link
                        to={`/customers/${c.id}`}
                        className="text-xs font-semibold text-[#1C1B18] underline hover:text-[#B85C44]"
                      >
                        Open →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 border-t border-[#E8E2D8] flex items-center justify-between text-xs text-[#6E6A61]">
            <span>
              Showing page {data.page} of {data.total_pages} ({data.total} customers)
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={data.page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="p-1.5 rounded-lg border border-[#E8E2D8] disabled:opacity-40 cursor-pointer hover:bg-[#F3EFE8]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                disabled={data.page >= data.total_pages}
                onClick={() => setPage((p) => p + 1)}
                className="p-1.5 rounded-lg border border-[#E8E2D8] disabled:opacity-40 cursor-pointer hover:bg-[#F3EFE8]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
