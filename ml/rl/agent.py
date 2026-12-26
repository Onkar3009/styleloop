"""Tabular Q-learning agent with epsilon-greedy exploration and decaying epsilon."""

from __future__ import annotations

import numpy as np

from ml.rl.simulator import NUM_ACTIONS, NUM_STATES, RetentionSimulator


def train_q_learning(
    sim: RetentionSimulator,
    episodes: int = 8000,
    alpha: float = 0.12,
    alpha_min: float = 0.01,
    eps_start: float = 1.0,
    eps_end: float = 0.05,
    seed: int = 42,
) -> np.ndarray:
    """Train a 54 x 4 tabular Q-table reproducibly on RetentionSimulator."""
    rng = np.random.default_rng(seed)
    q = np.zeros((NUM_STATES, NUM_ACTIONS), dtype=np.float64)
    gamma = sim.gamma
    steps = sim.episode_steps

    for ep in range(episodes):
        frac = ep / max(1, episodes - 1)
        eps = eps_start + (eps_end - eps_start) * frac
        lr = alpha + (alpha_min - alpha) * frac

        state = sim.reset(rng)
        for _ in range(steps):
            if rng.random() < eps:
                action = int(rng.integers(0, NUM_ACTIONS))
            else:
                action = int(np.argmax(q[state]))
            next_state, reward, _ = sim.step(state, action, rng)
            best_next = float(np.max(q[next_state]))
            td_target = reward + gamma * best_next
            q[state, action] += lr * (td_target - q[state, action])
            state = next_state

    return q
