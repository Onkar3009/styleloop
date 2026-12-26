"""Pydantic v2 request and response schemas with strict bounds validation."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: str
    data_mode: str
    data_source: str
    models_loaded: dict[str, bool]
    db_counts: dict[str, int]


class ChurnReason(BaseModel):
    feature: str
    value: float | None
    impact: float
    direction: str
    sentence: str


class ActionValue(BaseModel):
    action: str
    label: str
    q_value: float
    is_recommended: bool


class ProductSummary(BaseModel):
    article_id: str
    product_code: str
    prod_name: str
    product_group_name: str
    department_name: str
    colour_group_name: str
    base_price: float
    image_url: str
    similarity: float | None = None
    score: float | None = None
    visual_score: float | None = None
    popularity_score: float | None = None


class PurchaseItem(BaseModel):
    t_dat: str
    price: float
    sales_channel_id: int
    product: ProductSummary


class CustomerListItem(BaseModel):
    id: int
    display_label: str
    age: float | None
    fav_department: str
    churn_prob: float
    risk_tier: str
    avg_60d_spend: float
    revenue_at_risk: float
    days_since_last_purchase: float
    purchase_days_90d: float
    recommended_action: str
    recommended_action_label: str


class CustomersPageResponse(BaseModel):
    data_mode: str
    items: list[CustomerListItem]
    total: int
    page: int
    page_size: int
    total_pages: int


class CustomerFeaturesView(BaseModel):
    days_since_last_purchase: float
    purchase_days_30d: float
    purchase_days_90d: float
    purchase_days_180d: float
    total_spend: float
    avg_spend: float
    items_bought: float
    avg_gap_days: float | None
    days_since_first_purchase: float
    online_share: float
    unique_categories: float
    spend_trend_90v90: float
    age: float | None
    fav_department: str
    club_member_status: str
    fashion_news_frequency: str
    offers_lately: int


class CustomerDetailResponse(BaseModel):
    data_mode: str
    id: int
    display_label: str
    snapshot_date: str
    churn_prob: float
    risk_tier: str
    avg_60d_spend: float
    revenue_at_risk: float
    features: CustomerFeaturesView
    reasons: list[ChurnReason]
    purchases: list[PurchaseItem]
    recommendations: list[ProductSummary]
    rl_offer: dict[str, Any]


class WhatIfRequest(BaseModel):
    days_since_last_purchase: float = Field(ge=1, le=365)
    purchase_days_30d: float = Field(ge=0, le=30)
    purchase_days_90d: float = Field(ge=0, le=90)
    purchase_days_180d: float = Field(ge=0, le=180)
    spend_trend_90v90: float = Field(ge=-5.0, le=5.0)
    online_share: float = Field(ge=0.0, le=1.0)
    avg_60d_spend: float = Field(ge=0.0, le=50.0)
    offers_lately: int = Field(default=0, ge=0, le=2)


class WhatIfResponse(BaseModel):
    base_churn_prob: float
    new_churn_prob: float
    delta_prob: float
    risk_tier: str
    revenue_at_risk: float
    reasons: list[ChurnReason]
    rl_offer: dict[str, Any]


class ClassifyPrediction(BaseModel):
    category: str
    confidence: float


class ProductClassifyResponse(BaseModel):
    data_mode: str
    predicted_category: str
    confidence: float
    top_predictions: list[ClassifyPrediction]
    similar_items: list[ProductSummary]
    note: str


class SimulatorAssumptionsOverride(BaseModel):
    gross_margin_rate: float = Field(default=0.45, ge=0.10, le=0.90)
    lift_rec_email: float = Field(default=0.03, ge=0.0, le=0.30)
    lift_discount_10: float = Field(default=0.09, ge=0.0, le=0.40)
    lift_discount_20: float = Field(default=0.14, ge=0.0, le=0.50)
    contact_cost_email: float = Field(default=0.001, ge=0.0, le=0.05)
    contact_cost_discount: float = Field(default=0.002, ge=0.0, le=0.05)
    fatigue_1: float = Field(default=0.70, ge=0.10, le=1.0)
    fatigue_2plus: float = Field(default=0.35, ge=0.05, le=1.0)
    lapsed_lift_multiplier: float = Field(default=0.45, ge=0.05, le=1.0)
    train_episodes: int = Field(default=1500, ge=200, le=4000)
    eval_episodes: int = Field(default=500, ge=100, le=2000)
    n_seeds: int = Field(default=3, ge=1, le=5)
