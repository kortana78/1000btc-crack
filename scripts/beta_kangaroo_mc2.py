#!/usr/bin/env python3
"""Beta attack round 4 (TASK-013): powers-of-two jump distribution vs uniform (TASK-007 baseline).
Same scalar model/trials as beta_kangaroo_mc.py, but jump = 2^(h mod t) with t chosen per width
so E[jump] ~ sqrt(N)/2. Compares measured mean constant vs TASK-007 uniform-jump results
(2.483 @2^16, 2.473 @2^20, 2.390 @2^22). Output: research/beta/kangaroo_mc2.json
"""
import json, random, statistics
from pathlib import Path

MASK64 = (1 << 64) - 1
def h64(pos, seed):
    x = (pos + 0x9E3779B97F4A7C15 + seed * 0xBF58476D1CE4E5B9) & MASK64
    x ^= x >> 30; x = x * 0xBF58476D1CE4E5B9 & MASK64
    x ^= x >> 27; x = x * 0x94D049BB133111EB & MASK64
    return x ^ (x >> 31)

def run_trial(N, k, seed, t):
    total = 0
    trail = set()
    pos = N
    while pos > 0:
        trail.add(pos)
        pos -= 1 << (h64(pos, seed) % t)
        total += 1
        if total > 20 * N ** 0.5 + 10000: break
    for rnd in range(1000):
        wseed = seed + 1000003 * (rnd + 1)
        pos = k
        while pos < N:
            if pos in trail: return total
            pos += 1 << (h64(pos, wseed) % t)
            total += 1
            if total > 50 * N ** 0.5 + 100000: return None
    return None

out = {}
rng = random.Random(7)
for bits, trials in [(16, 200), (20, 100), (22, 50)]:
    N = 1 << bits; sq = N ** 0.5
    # choose t minimising |E[2^U] - sqrt(N)/2|, U uniform {0..t-1}: E=(2^t-1)/t
    t = min(range(2, 24), key=lambda tt: abs((2 ** tt - 1) / tt - sq / 2))
    mean_jump = (2 ** t - 1) / t
    steps = []
    for _ in range(trials):
        k = rng.randrange(N)
        r = run_trial(N, k, rng.randrange(1 << 30), t)
        if r is not None: steps.append(r / sq)
    out[f"2^{bits}"] = {"t": t, "mean_jump": mean_jump, "target_mean": sq / 2,
                       "trials_ok": len(steps), "trials_requested": trials,
                       "mean_steps_over_sqrtN": statistics.mean(steps) if steps else None,
                       "median_steps_over_sqrtN": statistics.median(steps) if steps else None}
    print(bits, out[f"2^{bits}"], flush=True)
out["baseline_uniform_TASK007"] = {"2^16": 2.483, "2^20": 2.473, "2^22": 2.390}
out["note"] = "Powers-of-two jumps (Pollard's suggested family) vs uniform jumps at matched mean. Scalar abstraction only; no negation/DP/GPU modelling."
Path("research/beta/kangaroo_mc2.json").write_text(json.dumps(out, indent=2))
print("written research/beta/kangaroo_mc2.json")
