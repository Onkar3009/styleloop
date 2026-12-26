"""Train, benchmark against 5 baselines, run +/-50% sensitivity test, and export RL artifacts."""

from __future__ import annotations

import json
from collections.abc import Callable
from pathlib import Path
from typing import Any

import numpy as np

from ml.rl.agent import train_q_learning
from ml.rl.simulator import (
    ACTION_LABELS,
    ACTION_NAMES,
    NUM_ACTIONS,
    RetentionSimulator,
    decode_state,
    load_assumptions,
)


def evaluate_policy(
    sim: RetentionSimulator,
    policy_fn: Callable[[int, np.random.Generator], int],
    n_episodes: int = 2000,
    seed: int = 100,
) -> float:
    """Return mean discounted cumulative profit over n_episodes fresh episodes."""
    rng = np.random.default_rng(seed)
    gamma = sim.gamma
    steps = sim.episode_steps
    total = 0.0
    for _ in range(n_episodes):
        state = sim.reset(rng)
        ep_ret = 0.0
        discount = 1.0
        for _ in range(steps):
            action = policy_fn(state, rng)
            state, reward, _ = sim.step(state, action, rng)
            ep_ret += discount * reward
            discount *= gamma
        total += ep_ret
    return total / float(n_episodes)


def _baseline_policies() -> dict[str, tuple[str, Callable[[int, np.random.Generator], int]]]:
    return {
        "never_offer": ("Never Offer", lambda s, r: 0),
        "always_10": ("Always 10% Off", lambda s, r: 2),
        "always_20": ("Always 20% Off", lambda s, r: 3),
        "random": ("Random Policy", lambda s, r: int(r.integers(0, NUM_ACTIONS))),
        "high_risk_10": ("10% Off if High Risk", lambda s, r: 2 if decode_state(s)[0] == 2 else 0),
    }


def benchmark_all(
    assumptions: dict[str, Any],
    lift_multiplier: float = 1.0,
    train_episodes: int = 8000,
    eval_episodes: int = 2000,
    n_seeds: int = 5,
    base_seed: int = 42,
    init_state_probs: np.ndarray | None = None,
) -> tuple[np.ndarray, dict[str, Any]]:
    """Train Q-learning across n_seeds and evaluate agent vs 5 baselines."""
    sim = RetentionSimulator(assumptions, lift_multiplier=lift_multiplier, init_state_probs=init_state_probs)
    seed_results: dict[str, list[float]] = {"q_learning": []}
    for key in _baseline_policies():
        seed_results[key] = []

    q_tables = []
    for i in range(n_seeds):
        train_seed = base_seed + i * 17
        eval_seed = base_seed + 10000 + i * 31
        q_tab = train_q_learning(sim, episodes=train_episodes, seed=train_seed)
        q_tables.append(q_tab)

        # Evaluate Q-learning greedily
        agent_profit = evaluate_policy(sim, lambda s, r, qt=q_tab: int(np.argmax(qt[s])), n_episodes=eval_episodes, seed=eval_seed)
        seed_results["q_learning"].append(agent_profit)

        for key, (_, fn) in _baseline_policies().items():
            bp = evaluate_policy(sim, fn, n_episodes=eval_episodes, seed=eval_seed)
            seed_results[key].append(bp)

    labels = {"q_learning": "Q-Learning Agent", **{k: v[0] for k, v in _baseline_policies().items()}}
    summary_policies = {}
    for key, vals in seed_results.items():
        arr = np.asarray(vals, dtype=float)
        summary_policies[key] = {
            "label": labels[key],
            "mean_profit": round(float(arr.mean()), 5),
            "std_profit": round(float(arr.std(ddof=0)), 5),
            "seed_profits": [round(float(x), 5) for x in arr],
        }

    # Action breakdown of average Q-table greedy policy
    mean_q = np.mean(q_tables, axis=0)
    greedy_actions = np.argmax(mean_q, axis=1)
    action_mix = {
        ACTION_NAMES[a]: {
            "label": ACTION_LABELS[a],
            "n_states": int(np.sum(greedy_actions == a)),
        }
        for a in range(NUM_ACTIONS)
    }

    best_key = max(summary_policies, key=lambda k: summary_policies[k]["mean_profit"])
    best_baseline_key = max(
        [k for k in summary_policies if k != "q_learning"],
        key=lambda k: summary_policies[k]["mean_profit"],
    )
    agent_wins = best_key == "q_learning"

    result = {
        "lift_multiplier": lift_multiplier,
        "train_episodes": train_episodes,
        "eval_episodes_per_seed": eval_episodes,
        "n_seeds": n_seeds,
        "policies": summary_policies,
        "action_mix_across_54_states": action_mix,
        "winner_key": best_key,
        "winner_label": labels[best_key],
        "best_baseline_key": best_baseline_key,
        "agent_beats_all_baselines": bool(agent_wins),
        "lift_vs_best_baseline_pct": round(
            (
                (summary_policies["q_learning"]["mean_profit"] - summary_policies[best_baseline_key]["mean_profit"])
                / max(1e-6, abs(summary_policies[best_baseline_key]["mean_profit"]))
            )
            * 100.0,
            2,
        ),
    }
    return mean_q, result


def train_and_export_rl(
    models_dir: Path | str = "models",
    assumptions_path: Path | str | None = None,
    train_episodes: int = 8000,
    eval_episodes: int = 2000,
    n_seeds: int = 5,
    data_source: str = "simulator_with_synthetic_anchors",
) -> dict[str, Any]:
    """Run main RL benchmark + -50% and +50% lift sensitivity tests and save artifacts."""
    out = Path(models_dir)
    out.mkdir(parents=True, exist_ok=True)
    assumptions = load_assumptions(assumptions_path)

    mean_q, main_res = benchmark_all(
        assumptions,
        lift_multiplier=1.0,
        train_episodes=train_episodes,
        eval_episodes=eval_episodes,
        n_seeds=n_seeds,
        base_seed=42,
    )
    _, sens_low = benchmark_all(
        assumptions,
        lift_multiplier=0.5,
        train_episodes=train_episodes,
        eval_episodes=eval_episodes,
        n_seeds=n_seeds,
        base_seed=42,
    )
    _, sens_high = benchmark_all(
        assumptions,
        lift_multiplier=1.5,
        train_episodes=train_episodes,
        eval_episodes=eval_episodes,
        n_seeds=n_seeds,
        base_seed=42,
    )

    np.save(out / "rl_qtable.npy", mean_q.astype(np.float32))

    report = {
        "is_simulation": True,
        "data_source": data_source,
        "disclaimer": "SIMULATION ONLY: H&M has no offer/discount logs. Profits are simulated discounted revenue units under ml/rl/assumptions.yaml.",
        "n_states": 54,
        "n_actions": 4,
        "action_names": ACTION_NAMES,
        "action_labels": ACTION_LABELS,
        "assumptions": assumptions,
        "main_run": main_res,
        "sensitivity": {
            "lift_minus_50pct": sens_low,
            "lift_nominal": main_res,
            "lift_plus_50pct": sens_high,
        },
        "limitations": [
            "All action lifts, fatigue decay, discount-habit penalties, margins, and contact costs are stated assumptions, not causal estimates from A/B tests.",
            "Tabular Q-learning discretizes continuous churn risk, recency, and customer value into 54 buckets.",
            "Use sensitivity results (-50% and +50% lifts) to judge robustness before trusting any policy.",
        ],
    }
    (out / "rl_results.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


if __name__ == "__main__":
    res = train_and_export_rl()
    main = res["main_run"]
    print(f"RL complete. Winner: {main['winner_label']} | Agent wins: {main['agent_beats_all_baselines']}")
    for _k, v in main["policies"].items():
        print(f"  {v['label']:24s} mean={v['mean_profit']:.5f} std={v['std_profit']:.5f}")
