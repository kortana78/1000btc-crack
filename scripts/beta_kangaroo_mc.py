#!/usr/bin/env python3
"""Beta attack round 1: scalar Pollard-kangaroo Monte Carlo constant measurement.

Model (shifted frame [0,N)): tame trail walks DOWN from N storing visited scalars;
wild walk starts at target k and steps UP with the SAME deterministic jump function
(hash of position); on overshoot (>=N) the wild walk restarts with a new hash seed
(parallel-herd restart abstraction). Jump sizes uniform 1..M, M=int(sqrt(N)) (mean ~sqrt(N)/2).
Measures total jumps (tame trail + all wild rounds) / sqrt(N) over trials at N=2^16,2^20,2^22.
This is an unoptimized single-trail scalar simulation — it tests the classic (2+o(1))sqrt(N)
scaling band, NOT curve/GPU performance and NOT negation symmetry (TASK-002/004 handle that).
Output: research/beta/kangaroo_mc.json
"""
import json, random, statistics
from pathlib import Path

MASK64 = (1 << 64) - 1
def h64(pos, seed):
    x = (pos + 0x9E3779B97F4A7C15 + seed * 0xBF58476D1CE4E5B9) & MASK64
    x ^= x >> 30; x = x * 0xBF58476D1CE4E5B9 & MASK64
    x ^= x >> 27; x = x * 0x94D049BB133111EB & MASK64
    return x ^ (x >> 31)

def run_trial(N, k, seed):
    M = max(2, int(N ** 0.5))
    total = 0
    # tame trail
    trail = set()
    pos = N
    while pos > 0:
        trail.add(pos)
        pos -= 1 + h64(pos, seed) % M
        total += 1
        if total > 20 * N ** 0.5 + 10000: break
    # wild rounds
    for rnd in range(1000):
        wseed = seed + 1000003 * (rnd + 1)
        pos = k
        while pos < N:
            if pos in trail:
                return total
            pos += 1 + h64(pos, wseed) % M
            total += 1
            if total > 50 * N ** 0.5 + 100000: return None
    return None

out = {}
rng = random.Random(7)
for bits, trials in [(16, 200), (20, 100), (22, 50)]:
    N = 1 << bits; sq = N ** 0.5; steps = []
    for _ in range(trials):
        k = rng.randrange(N)
        t = run_trial(N, k, rng.randrange(1 << 30))
        if t is not None: steps.append(t / sq)
    out[f"2^{bits}"] = {"trials_ok": len(steps), "trials_requested": trials,
                       "mean_steps_over_sqrtN": statistics.mean(steps) if steps else None,
                       "median_steps_over_sqrtN": statistics.median(steps) if steps else None}
    print(bits, out[f"2^{bits}"], flush=True)
out["theory_reference"] = {"classic_proven": 2.0, "negation_empirical_RCKangaroo": 1.15,
                           "note": "simulation is unoptimized single-trail classic kangaroo; negation quotient effect is curve-level (TASK-002), not modelled here"}
Path("research/beta/kangaroo_mc.json").write_text(json.dumps(out, indent=2))
print("written research/beta/kangaroo_mc.json")
