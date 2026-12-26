import type {
  ClassifyResult,
  CustomerDetail,
  CustomersPage,
  DashboardSummary,
  ModelsReport,
  ProductSummary,
  SimulatorResults,
  WhatIfResponse,
} from "./types";

const RAW_BASE = (import.meta.env.VITE_API_URL as string | undefined) || "";
export const API_BASE = RAW_BASE.replace(/\/+$/, "");

type WakeListener = (waking: boolean) => void;
const wakeListeners = new Set<WakeListener>();
let activeSlowCount = 0;

export function subscribeServerWake(fn: WakeListener): () => void {
  wakeListeners.add(fn);
  return () => wakeListeners.delete(fn);
}

function setSlowDelta(delta: number) {
  activeSlowCount = Math.max(0, activeSlowCount + delta);
  const waking = activeSlowCount > 0;
  wakeListeners.forEach((fn) => fn(waking));
}

export function resolveImageUrl(path: string): string {
  if (path.startsWith("http")) return path;
  return `${API_BASE}${path}`;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  let markedSlow = false;
  const timer = window.setTimeout(() => {
    markedSlow = true;
    setSlowDelta(1);
  }, 2500);

  try {
    const res = await fetch(`${API_BASE}${path}`, init);
    if (!res.ok) {
      let msg = `Request failed (${res.status})`;
      try {
        const err = await res.json();
        if (typeof err?.detail === "string") msg = err.detail;
      } catch {
        // ignore JSON parse error
      }
      throw new Error(msg);
    }
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
    if (markedSlow) setSlowDelta(-1);
  }
}

export const api = {
  health: () => apiFetch<{ status: string; data_mode: string; data_source: string }>("/health"),
  dashboard: () => apiFetch<DashboardSummary>("/api/dashboard/summary"),
  customers: (params: {
    page: number;
    page_size: number;
    risk_tier?: string;
    search?: string;
    sort_by: string;
    order: "asc" | "desc";
  }) => {
    const sp = new URLSearchParams();
    sp.set("page", String(params.page));
    sp.set("page_size", String(params.page_size));
    sp.set("sort_by", params.sort_by);
    sp.set("order", params.order);
    if (params.risk_tier) sp.set("risk_tier", params.risk_tier);
    if (params.search?.trim()) sp.set("search", params.search.trim());
    return apiFetch<CustomersPage>(`/api/customers?${sp.toString()}`);
  },
  customerDetail: (id: number) => apiFetch<CustomerDetail>(`/api/customers/${id}`),
  customerWhatIf: (
    id: number,
    payload: {
      days_since_last_purchase: number;
      purchase_days_30d: number;
      purchase_days_90d: number;
      purchase_days_180d: number;
      spend_trend_90v90: number;
      online_share: number;
      avg_60d_spend: number;
      offers_lately: number;
    },
  ) =>
    apiFetch<WhatIfResponse>(`/api/customers/${id}/what-if`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  sampleProducts: (limit = 18) =>
    apiFetch<{ data_mode: string; items: ProductSummary[] }>(`/api/products?limit=${limit}`),
  similarProducts: (articleId: string, topK = 6) =>
    apiFetch<{ product: ProductSummary; similar_items: ProductSummary[] }>(
      `/api/products/${encodeURIComponent(articleId)}/similar?top_k=${topK}`,
    ),
  classifyImage: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return apiFetch<ClassifyResult>("/api/products/classify", {
      method: "POST",
      body: form,
    });
  },
  simulatorResults: () => apiFetch<SimulatorResults>("/api/simulator/results"),
  simulatorRun: (payload: Record<string, number>) =>
    apiFetch<{ is_simulation: boolean; disclaimer: string; result: SimulatorResults["main_run"] }>(
      "/api/simulator/run",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    ),
  modelsReport: () => apiFetch<ModelsReport>("/api/models"),
};
