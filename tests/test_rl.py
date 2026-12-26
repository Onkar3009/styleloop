"""RL simulator and tabular Q-learning unit tests."""

import numpy as np

from ml.rl.agent import train_q_learning
from ml.rl.simulator import (
    NUM_ACTIONS,
    NUM_STATES,
    RetentionSimulator,
    decode_state,
    encode_state,
    load_assumptions,
)


def test_state_encode_decode_bijection():
    seen = set()
    for c in range(3):
        for r in range(3):
            for o in range(3):
                for v in range(2):
                    s = encode_state(c, r, o, v)
                    assert 0 <= s < NUM_STATES
                    assert decode_state(s) == (c, r, o, v)
                    seen.add(s)
    assert len(seen) == 54


def test_q_learning_reproducible_and_valid_shape():
    cfg = load_assumptions()
    sim = RetentionSimulator(cfg)
    q1 = train_q_learning(sim, episodes=200, seed=123)
    q2 = train_q_learning(sim, episodes=200, seed=123)
    assert q1.shape == (NUM_STATES, NUM_ACTIONS)
    assert np.allclose(q1, q2)
    assert np.isfinite(q1).all()


def test_fatigue_reduces_action_lift():
    cfg = load_assumptions()
    sim = RetentionSimulator(cfg)
    fresh_lift = sim.purchase_probability(encode_state(1, 0, 0, 1), 3) - sim.purchase_probability(encode_state(1, 0, 0, 1), 0)
    fatigued_lift = sim.purchase_probability(encode_state(1, 0, 2, 1), 3) - sim.purchase_probability(encode_state(1, 0, 2, 1), 0)
    assert fatigued_lift < fresh_lift
