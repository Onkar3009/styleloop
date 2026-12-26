"""54-state, 4-action fashion retention MDP simulator.

State space (3 x 3 x 3 x 2 = 54 discrete states):
  - churn_risk:    0=low, 1=mid, 2=high
  - recency:       0=recent, 1=cooling, 2=lapsed
  - offers_lately: 0=none, 1=one, 2=two_plus
  - value_tier:    0=low, 1=high

Action space (4 actions):
  - 0: nothing
  - 1: rec_email
  - 2: discount_10
  - 3: discount_20

Explicitly built on stated assumptions in ml/rl/assumptions.yaml.
"""

from __future__ import annotations

from copy import deepcopy
from pathlib import Path
from typing import Any

import numpy as np
import yaml

ACTION_NAMES = ["nothing", "rec_email", "discount_10", "discount_20"]
ACTION_LABELS = [
    "No Offer",
    "Recommendation Email",
    "10% Discount",
    "20% Discount",
]
CHURN_LABELS = ["low", "mid", "high"]
RECENCY_LABELS = ["recent", "cooling", "lapsed"]
OFFERS_LABELS = ["0", "1", "2+"]
VALUE_LABELS = ["low", "high"]

NUM_STATES = 3 * 3 * 3 * 2  # 54
NUM_ACTIONS = 4


def load_assumptions(path: Path | str | None = None) -> dict[str, Any]:
    if path is None:
        path = Path(__file__).parent / "assumptions.yaml"
    return yaml.safe_load(Path(path).read_text(encoding="utf-8"))


def encode_state(churn_risk: int, recency: int, offers_lately: int, value_tier: int) -> int:
    return (((churn_risk * 3) + recency) * 3 + offers_lately) * 2 + value_tier


def decode_state(state: int) -> tuple[int, int, int, int]:
    value_tier = state % 2
    rem = state // 2
    offers_lately = rem % 3
    rem //= 3
    recency = rem % 3
    churn_risk = rem // 3
    return churn_risk, recency, offers_lately, value_tier


def describe_state(state: int) -> dict[str, str]:
    c, r, o, v = decode_state(state)
    return {
        "churn_risk": CHURN_LABELS[c],
        "recency": RECENCY_LABELS[r],
        "offers_lately": OFFERS_LABELS[o],
        "value_tier": VALUE_LABELS[v],
    }


def churn_to_bucket(churn_prob: float) -> int:
    if churn_prob >= 0.65:
        return 2
    if churn_prob >= 0.35:
        return 1
    return 0


def recency_to_bucket(days_since_last: float) -> int:
    if days_since_last <= 30:
        return 0
    if days_since_last <= 75:
        return 1
    return 2


def value_to_bucket(avg_60d_spend: float, median_spend: float) -> int:
    return 1 if avg_60d_spend >= median_spend else 0


class RetentionSimulator:
    """Two-week-step Markov simulator driven entirely by explicit YAML assumptions."""

    def __init__(
        self,
        assumptions: dict[str, Any],
        lift_multiplier: float = 1.0,
        init_state_probs: np.ndarray | None = None,
    ):
        self.cfg = deepcopy(assumptions)
        self.lift_multiplier = float(lift_multiplier)
        self.episode_steps = int(self.cfg["time"]["episode_steps"])
        self.gamma = float(self.cfg["time"]["discount_gamma"])
        self.margin_rate = float(self.cfg["economics"]["gross_margin_rate"])
        self.low_order = float(self.cfg["economics"]["low_value_order_units"])
        self.high_order = float(self.cfg["economics"]["high_value_order_units"])
        self.base_prob = np.asarray(self.cfg["base_purchase_prob"], dtype=float)
        self.fatigue_mult = list(self.cfg["fatigue_multiplier"])
        self.lapsed_mult = float(self.cfg["lapsed_lift_multiplier"])
        self.habit_1 = float(self.cfg["discount_habit_penalty"]["offers_1"])
        self.habit_2p = float(self.cfg["discount_habit_penalty"]["offers_2plus"])
        self.churn_drift = float(self.cfg["churn_drift_no_buy"])
        self.churn_recover = float(self.cfg["churn_recover_on_buy"])

        if init_state_probs is not None:
            p = np.asarray(init_state_probs, dtype=float)
            self.init_state_probs = p / p.sum()
        else:
            # Realistic default initial mix (customers start with 0 recent offers)
            p = np.zeros(NUM_STATES, dtype=float)
            for c, wc in enumerate([0.35, 0.35, 0.30]):
                for r, wr in enumerate([0.40, 0.35, 0.25]):
                    for v, wv in enumerate([0.60, 0.40]):
                        p[encode_state(c, r, 0, v)] = wc * wr * wv
            self.init_state_probs = p / p.sum()

    def purchase_probability(self, state: int, action: int) -> float:
        c, r, o, _ = decode_state(state)
        base = self.base_prob[c, r]
        # Discount conditioning reduces willingness to pay full price
        if action in (0, 1):
            if o == 1:
                base *= self.habit_1
            elif o >= 2:
                base *= self.habit_2p

        action_name = ACTION_NAMES[action]
        raw_lift = float(self.cfg["action_lift"][action_name]) * self.lift_multiplier
        fatigue = float(self.fatigue_mult[min(o, 2)])
        lapsed = self.lapsed_mult if r == 2 else 1.0
        p = base + raw_lift * fatigue * lapsed
        return float(np.clip(p, 0.01, 0.95))

    def step(self, state: int, action: int, rng: np.random.Generator) -> tuple[int, float, bool]:
        c, r, o, v = decode_state(state)
        action_name = ACTION_NAMES[action]
        contact_cost = float(self.cfg["contact_costs"][action_name])
        discount = float(self.cfg["discount_rates"][action_name])
        order_units = self.high_order if v == 1 else self.low_order

        p_buy = self.purchase_probability(state, action)
        bought = bool(rng.random() < p_buy)

        if bought:
            # Net revenue after discount minus COGS (1 - gross_margin_rate) * full price
            gross_margin_before_disc = order_units * self.margin_rate
            discount_cost = order_units * discount
            reward = gross_margin_before_disc - discount_cost - contact_cost
        else:
            reward = -contact_cost

        # State transitions
        if bought:
            next_r = 0
            next_c = max(0, c - 1) if rng.random() < self.churn_recover else c
        else:
            next_r = min(2, r + 1)
            next_c = min(2, c + 1) if rng.random() < self.churn_drift else c

        # Sending a promo increments recent offers; doing nothing decays fatigue
        if action in (2, 3):
            next_o = min(2, o + 1)
        elif action == 1:
            next_o = min(2, o + (1 if rng.random() < 0.35 else 0))
        else:
            next_o = max(0, o - 1)

        next_state = encode_state(next_c, next_r, next_o, v)
        return next_state, float(reward), bought

    def reset(self, rng: np.random.Generator) -> int:
        return int(rng.choice(NUM_STATES, p=self.init_state_probs))
