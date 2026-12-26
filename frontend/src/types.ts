export interface ChurnReason {
  feature: string;
  value: number | null;
  impact: number;
  direction: "risk_up" | "risk_down";
  sentence: string;
}

export interface ActionValue {
  action: string;
  label: string;
  q_value: number;
  is_recommended: boolean;
}

export interface RLOffer {
  is_simulation: boolean;
  state_id: number;
  state_description: {
    churn_risk: string;
    recency: string;
    offers_lately: string;
    value_tier: string;
  };
  recommended_action: string;
  recommended_label: string;
  actions: ActionValue[];
  note: string;
}

export interface ProductSummary {
  article_id: string;
  product_code: string;
  prod_name: string;
  product_group_name: string;
  department_name: string;
  colour_group_name: string;
  base_price: number;
  image_url: string;
  similarity?: number | null;
  score?: number | null;
  visual_score?: number | null;
  popularity_score?: number | null;
}

export interface DashboardSummary {
  data_mode: string;
  data_source: string;
  snapshot_date?: string;
  total_customers: number;
  high_risk_count: number;
  medium_risk_count: number;
  low_risk_count: number;
  avg_churn_prob: number;
  total_revenue_at_risk: number;
  revenue_unit_note?: string;
  risk_histogram: { range: string; count: number }[];
  top_reasons: { feature: string; count: number; share: number }[];
  recommended_actions_split: { action: string; label: string; count: number }[];
}

export interface CustomerListItem {
  id: number;
  display_label: string;
  age: number | null;
  fav_department: string;
  churn_prob: number;
  risk_tier: "low" | "medium" | "high";
  avg_60d_spend: number;
  revenue_at_risk: number;
  days_since_last_purchase: number;
  purchase_days_90d: number;
  recommended_action: string;
  recommended_action_label: string;
}

export interface CustomersPage {
  data_mode: string;
  items: CustomerListItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface CustomerDetail {
  data_mode: string;
  id: number;
  display_label: string;
  snapshot_date: string;
  churn_prob: number;
  risk_tier: "low" | "medium" | "high";
  avg_60d_spend: number;
  revenue_at_risk: number;
  features: {
    days_since_last_purchase: number;
    purchase_days_30d: number;
    purchase_days_90d: number;
    purchase_days_180d: number;
    total_spend: number;
    avg_spend: number;
    items_bought: number;
    avg_gap_days: number | null;
    days_since_first_purchase: number;
    online_share: number;
    unique_categories: number;
    spend_trend_90v90: number;
    age: number | null;
    fav_department: string;
    club_member_status: string;
    fashion_news_frequency: string;
    offers_lately: number;
  };
  reasons: ChurnReason[];
  purchases: {
    t_dat: string;
    price: number;
    sales_channel_id: number;
    product: ProductSummary;
  }[];
  recommendations: ProductSummary[];
  rl_offer: RLOffer;
}

export interface WhatIfResponse {
  base_churn_prob: number;
  new_churn_prob: number;
  delta_prob: number;
  risk_tier: "low" | "medium" | "high";
  revenue_at_risk: number;
  reasons: ChurnReason[];
  rl_offer: RLOffer;
}

export interface PolicyMetric {
  label: string;
  mean_profit: number;
  std_profit: number;
  seed_profits: number[];
}

export interface SimulatorBenchmark {
  lift_multiplier: number;
  train_episodes: number;
  eval_episodes_per_seed: number;
  n_seeds: number;
  policies: Record<string, PolicyMetric>;
  action_mix_across_54_states: Record<string, { label: string; n_states: number }>;
  winner_key: string;
  winner_label: string;
  best_baseline_key: string;
  agent_beats_all_baselines: boolean;
  lift_vs_best_baseline_pct: number;
}

export interface SimulatorResults {
  is_simulation: boolean;
  data_source: string;
  disclaimer: string;
  assumptions: Record<string, any>;
  main_run: SimulatorBenchmark;
  sensitivity: {
    lift_minus_50pct: SimulatorBenchmark;
    lift_nominal: SimulatorBenchmark;
    lift_plus_50pct: SimulatorBenchmark;
  };
  limitations: string[];
}

export interface ClassifyResult {
  data_mode: string;
  predicted_category: string;
  confidence: number;
  top_predictions: { category: string; confidence: number }[];
  similar_items: ProductSummary[];
  note: string;
}

export interface ModelsReport {
  data_mode: string;
  data_source: string;
  banner: string;
  churn: Record<string, any>;
  vision: Record<string, any>;
  recommender: Record<string, any>;
  rl: SimulatorResults;
}
