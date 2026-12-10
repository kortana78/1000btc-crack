#!/usr/bin/env python3
"""Beta TASK-004: independent audit of the 2026 GLV-kangaroo proposal (Churchwell).

1. Verifies beta/lambda constants (beta^3=1 mod p, lambda^3=1 mod n, psi(Q)=lambda*Q).
2. Recalculates the paper's K-factor arithmetic (internal inconsistencies).
3. Toy-model (scalar group Z_q, q=2^31-1): interval-class intersection test —
   do GLV equivalence classes create extra tame/wild collisions inside an interval?
4. Per-step canonicalization scrambling test: d -> lambda^j (d+jump) mod q leaves the interval.
5. Corrected expected-operation table for puzzles #71/#135/#140.
Output: research/beta/glv_audit.json
"""
import hashlib, json, math, random, sys
sys.path.insert(0, "scripts")
from alpha_forensics import mul as ec_mul  # affine secp256k1 scalar mult -> (x,y)

P = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEFFFFFC2F
N = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141
BETA = 0x7AE96A2B657C07106E64479EAC3434E99CF0497512F58995C1396C28719501EE
LAM = 0x5363AD4CC05C30E0A5261C028812645A122E22EA20816678DF02967C1B23BD72

out = {}
# 1. constants (point #65 from Alpha-validated dataset constants: use k=3..small instead of downloading)
out["beta_cube_root_of_unity_mod_p"] = pow(BETA, 3, P) == 1 and BETA % P != 1
out["lambda_cube_root_of_unity_mod_n"] = pow(LAM, 3, N) == 1 and LAM % N != 1
x, y = ec_mul(7)  # 7G
psi = (BETA * x % P, y)
lamQ = ec_mul(LAM * 7 % N)
out["psi_is_lambda_scaling"] = psi == lamQ

# 2. paper arithmetic (Churchwell 2026): abstract K 0.66 / 42%; S4.2 10% overhead -> 1.55x; S5.2 28.6% -> 1.236x; README 0.72 / 37%
s3 = math.sqrt(3)
out["paper_arithmetic"] = {
    "1.15/sqrt3": 1.15 / s3,
    "abstract_reduction_pct": (1 - (1.15 / s3) / 1.15) * 100,
    "S4.2_net_speedup_x": (1 - 0.10) * s3,
    "S4.2_implied_K": 1.15 / ((1 - 0.10) * s3),
    "S5.2_net_speedup_x": (1 - 0.286) * s3,
    "S5.2_implied_K": 1.15 / ((1 - 0.286) * s3),
    "readme_K0.72_reduction_pct": (1 - 0.72 / 1.15) * 100,
    "readme_K0.72_with_28.6pct_overhead_K": 0.72 * 1.286,
}

# 3+4. toy scalar model in Z_q, q = 2^31-1 (prime, ==1 mod 3 so cube roots of unity exist)
q = 2147483647
lam = next(pow(g, (q - 1) // 3, q) for g in range(2, 50) if pow(g, (q - 1) // 3, q) != 1)
assert pow(lam, 3, q) == 1 and lam != 1
lam2 = lam * lam % q
rng = random.Random(42)
I0, W = 10_000_000, 1 << 20  # interval [I0, I0+W)
def canon(s):
    return min(s % q, lam * s % q, lam2 * s % q, (-s) % q, (-lam * s) % q, (-lam2 * s) % q)
M = 20000
A = set(rng.randrange(I0, I0 + W) for _ in range(M))
B = set(rng.randrange(I0, I0 + W) for _ in range(M))
raw_inter = len(A & B)
canon_inter = len({canon(s) for s in A} & {canon(s) for s in B})
out["toy_interval_class_test"] = {
    "q": q, "interval_width": W, "set_sizes": [len(A), len(B)],
    "raw_intersection": raw_inter, "canonical_intersection": canon_inter,
    "extra_canonical_collisions": canon_inter - raw_inter,
    "expected_raw_random": M * M / W,
    "expected_extra_canonical_random": M * M * 6 / q,
    "note": "Sets are random interval subsets (walk positions are interval-confined in any directional kangaroo). Canonical matching adds ~0 collisions vs the raw overlap — no sqrt(3) gain.",
}
# per-step canonicalization scrambling
def scramble(steps=8, trials=4000):
    fracs = []
    for _ in range(steps):
        pass
    in_interval = [0] * (steps + 1)
    for _ in range(trials):
        d = I0 + rng.randrange(W)
        in_interval[0] += 1
        for t in range(1, steps + 1):
            d = d + rng.randrange(1, 2048)
            j = rng.randrange(3)  # canonicalization outcome ~uniform (min of 3)
            d = (pow(lam, j, q) * d) % q
            if I0 <= d < I0 + W: in_interval[t] += 1
    return [round(c / trials, 4) for c in in_interval]
out["per_step_canonicalization_survival_in_interval"] = scramble()
out["toy_lambda"] = lam

# 5. corrected ops table: interval width for puzzle b is 2^(b-1); ops = K * sqrt(width)
def ops(K, bits): return K * (2.0 ** ((bits - 1) / 2))
out["ops_table"] = {}
for name, K in [("classic_proven_2.0", 2.0), ("negation_RCKangaroo_empirical_1.15", 1.15),
                ("paper_claim_0.66", 0.664), ("paper_claim_0.72", 0.72), ("paper_S5.2_implied_0.93", 0.93),
                ("gaudry_schost_GLV_2D_0.985_theory", 0.985)]:
    out["ops_table"][name] = {f"puzzle_{b}": ops(K, b) for b in (71, 135, 140)}
out["bruteforce_hash_only_puzzle71_expected_trials"] = 2.0 ** 69
out["prob_lambda_maps_interval240_into_interval140"] = f"2^{139-256} = {2.0**(139-256):.2e} per point (puzzle #140 scale)"

import pathlib
pathlib.Path("research/beta").mkdir(parents=True, exist_ok=True)
pathlib.Path("research/beta/glv_audit.json").write_text(json.dumps(out, indent=2))
print(json.dumps(out, indent=2))
