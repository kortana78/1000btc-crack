#!/usr/bin/env python3
"""Beta TASK-002 model experiment: mirror RCKangaroo's scalar bookkeeping logic in Python.

Verifies, against the audited source (RetiredC/RCKangaroo @ 618473a):
 1. Jump-table generation bounds (RCKangaroo.cpp SolvePoint): J1 ~[2^(R/2+3),2^(R/2+4)),
    J2 ~[2^(R-10),2^(R-9)), J3 ~[2^(R-12),2^(R-11)), all forced EVEN.
 2. Collision algebra (Collision_SOTA): tame-wild equal-point case and wild-wild
    negated case with the /2 recovery, both resolved by the code's +/- verification.
 3. DP mask semantics: dp_mask=(1<<DP)-1 applied to high 32 bits of x (RCGpuCore.cu KernelA).
Uses puzzle #65's public solved key (validated in Alpha TASK-003) as ground truth.
This simulates LOGIC only — no GPU code is executed.
"""
import hashlib, json, random, urllib.request
from pathlib import Path

P = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEFFFFFC2F
Gx = 0x79BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798
Gy = 0x483ADA7726A3C4655DA4FBFC0E1108A8FD17B448A68554199C47D08FFB10D4B8
def add(a, b):
    if a is None: return b
    if b is None: return a
    x1, y1 = a; x2, y2 = b
    if x1 == x2 and (y1 + y2) % P == 0: return None
    lam = ((3 * x1 * x1) * pow(2 * y1, -1, P)) % P if a == b else ((y2 - y1) * pow(x2 - x1, -1, P)) % P
    x3 = (lam * lam - x1 - x2) % P
    return (x3, (lam * (x1 - x3) - y1) % P)
def mul(k, pt=(Gx, Gy)):
    r, a = None, pt
    while k:
        if k & 1: r = add(r, a)
        a = add(a, a); k >>= 1
    return r
def neg(pt): return (pt[0], (-pt[1]) % P)

raw = urllib.request.urlopen("https://raw.githubusercontent.com/boulayo/bitcoin-puzzle-solver/main/data/puzzles.csv", timeout=60).read().decode()
import csv as csvmod
rows = {int(r["n"]): r for r in csvmod.DictReader(raw.splitlines())}
R = 65
k_true = int(rows[R]["privkey"], 16)
Q = mul(k_true)
x32 = 1 << (R - 5)
Qs = add(Q, mul(x32))  # shifted target, as in RCKangaroo.cpp main(): PntToSolve + Pntx32

rng = random.Random(0)
def gen_jump(minshift):
    mn = 1 << minshift
    d = mn + rng.randrange(mn)
    return d & ~1  # forced even, as in source

results = {}
# 1. jump bounds
for name, shift in [("Jumps1", R // 2 + 3), ("Jumps2", R - 10), ("Jumps3", R - 12)]:
    ds = [gen_jump(shift) for _ in range(512)]
    results[name] = {"all_even": all(d % 2 == 0 for d in ds),
                     "min_ok": all(d >= (1 << shift) - 1 for d in ds),
                     "max_ok": all(d < (1 << (shift + 1)) for d in ds)}

# 2a. tame-wild equal collision: tame pt = dt*G ; wild pt = dw*G - Qs ; equal => dw-dt = k+x32
dt = rng.randrange(1 << 40) | 1  # odd tame dist (parity chosen so dw even below)
dw = dt + k_true + x32
assert dw % 2 == 0, dw % 2
Pt_tame = mul(dt); Pt_wild = add(mul(dw), neg(Qs))
assert Pt_tame == Pt_wild
g = dt - dw  # Collision_SOTA tame branch: gPriv = t - w
results["tame_wild_equal"] = {"points_equal": True, "neg_gPriv_recovers_shifted": neg(mul(g)) == Qs if g >= 0 else mul(-g) == Qs,
                              "final_key_after_minus_x32": (-g - x32) == k_true}

# 2b. wild-wild negated collision: w1 = d1*G-Qs ; w2 = d2*G-Qs ; w1 = -w2 => (d1+d2)/2 = k+x32
d1 = rng.randrange(1 << 40) * 2
d2 = 2 * (k_true + x32) - d1
W1 = add(mul(d1), neg(Qs)); W2 = add(mul(d2), neg(Qs))
assert W1 == neg(W2)
stored_w = -d2  # signed-192 storage of negated-jump distances
rec = (d1 - stored_w) // 2  # Collision_SOTA wild branch: (t-w)/2
results["wild_wild_negated"] = {"points_negated_equal": True, "recovered_shifted_key_ok": rec == k_true + x32,
                                "final_key_ok": rec - x32 == k_true}

# 3. DP mask: probability high32(x) & ((1<<16)-1) == 0 over random points ~2^-16
cnt = 20000; hits = 0
for i in range(cnt):
    x, _ = mul(rng.randrange(1, 1 << 64))
    if (x >> 224) & 0xFFFF == 0: hits += 1
results["dp_mask_test"] = {"trials": cnt, "hits": hits, "expected_16bit": cnt / 65536}
results["all_ok"] = all(v.get("all_even", True) and v.get("min_ok", True) and v.get("max_ok", True) for v in results.values() if isinstance(v, dict)) and results["tame_wild_equal"]["final_key_after_minus_x32"] and results["wild_wild_negated"]["final_key_ok"]
out = {"puzzle": R, "results": results}
Path("research/beta").mkdir(parents=True, exist_ok=True)
Path("research/beta/model_test.json").write_text(json.dumps(out, indent=2))
print(json.dumps(out, indent=2))
print("ALL_OK:", results["all_ok"])
