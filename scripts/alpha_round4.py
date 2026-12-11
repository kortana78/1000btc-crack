#!/usr/bin/env python3
"""Alpha attack round 4 (TASK-012): remaining bounded spaces.
1) Pre-hash-mixing Armory variant: k' = cc*k mod n (geometric scalars), cc derived (HMAC) and cc=root variants.
2) Wider timestamp windows at per-minute granularity 2012-01-01..2015-01-01 for hash-counter (s:i) and Java Random, both masks.
3) Expanded generated phrase dictionary phrase-counter cascades, both masks.
Criterion: strict #2..#12 cascade. Output: research/alpha/round4_summary.json
"""
import hashlib, hmac, json, sys, time
sys.path.insert(0, "scripts")
from pathlib import Path
from alpha_mask_variants import KNOWN, mask_low, mask_high, JavaRandom

N = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141
def sha256d(b): return hashlib.sha256(hashlib.sha256(b).digest()).digest()
def check_seq(seq, off, mf):
    for idx, kval in enumerate(seq):
        n = idx + 1 + off
        if 2 <= n <= 12 and mf(kval, n) != KNOWN[n]: return False
    return True

results = {}
t0 = time.time()

# ---- 1) pre-mixing Armory geometric variant ----
def roots():
    for i in range(100000):
        yield f"intBE:{i}", i.to_bytes(32, "big")
        yield f"intLE:{i}", i.to_bytes(32, "little")
    for ts in range(1417392000, 1422758400, 3600):
        yield f"tsBE:{ts}", ts.to_bytes(32, "big")

hits_premix = []
evals = 0
for label, root32 in roots():
    root_int = int.from_bytes(root32, "big") % N
    if root_int == 0: continue
    cc_derived = int.from_bytes(hmac.new(sha256d(root32), b"Derive Chaincode from Root Key", hashlib.sha256).digest(), "big")
    for cc_name, cc in (("derived", cc_derived), ("cc=root", root_int)):
        if cc % N == 0: continue
        seq = []
        k = root_int
        for _ in range(14):
            seq.append(k); k = (cc * k) % N
        for off in (0, 1):
            for side, mf in (("low", mask_low), ("high", mask_high)):
                evals += 1
                if check_seq(seq, off, mf):
                    hits_premix.append({"root": label, "cc": cc_name, "offset": off, "side": side})
                    print("HIT premix", hits_premix[-1], flush=True)
results["armory_premixing_geometric"] = {"evaluations": evals, "hits": hits_premix,
                                         "runtime_s": round(time.time() - t0, 1)}
print("premix done", results["armory_premixing_geometric"], flush=True)

# ---- 2) wider windows, per-minute 2012..2014 ----
MINUTE_SEEDS = range(1325376000, 1420070400, 60)  # 2012-01-01 .. 2015-01-01 per-minute
def check_both_masks(gen_fn):
    """gen_fn(yield index) -> source ints for puzzles 1..12 (lazy). Returns (low_ok, high_ok)."""
    low_ok = high_ok = True
    for idx, s in enumerate(gen_fn):
        n = idx + 1
        if n < 2 or n > 12: continue
        if low_ok and mask_low(s, n) != KNOWN[n]: low_ok = False
        if high_ok and mask_high(s, n) != KNOWN[n]: high_ok = False
        if not low_ok and not high_ok: break
    return low_ok, high_ok

t1 = time.time(); hits_hash = []; cnt = 0
for seed in MINUTE_SEEDS:
    cnt += 1
    def gen(seed=seed):
        for i in range(12):
            yield int.from_bytes(hashlib.sha256(f"{seed}:{i}".encode()).digest(), "big")
    lo, hi = check_both_masks(gen())
    if lo: hits_hash.append({"seed": seed, "side": "low"})
    if hi: hits_hash.append({"seed": seed, "side": "high"})
results["hash_counter_wide_perminute"] = {"seeds_tried": cnt, "hits": hits_hash, "runtime_s": round(time.time() - t1, 1)}
print("hash wide done", results["hash_counter_wide_perminute"], flush=True)

t1 = time.time(); hits_java = []; cnt = 0
for seed in MINUTE_SEEDS:
    cnt += 1
    def gen(seed=seed):
        r = JavaRandom(seed)
        for _ in range(12):
            s = 0
            for _ in range(4): s = (s << 64) | r.next_long_u64()
            yield s
    lo, hi = check_both_masks(gen())
    if lo: hits_java.append({"seed": seed, "side": "low"})
    if hi: hits_java.append({"seed": seed, "side": "high"})
results["java_random_wide_perminute"] = {"seeds_tried": cnt, "hits": hits_java, "runtime_s": round(time.time() - t1, 1)}
print("java wide done", results["java_random_wide_perminute"], flush=True)

# ---- 3) expanded phrase dictionary ----
CORE = ["bitcoin", "satoshi", "puzzle", "secret", "nakamoto", "crypto", "wallet", "genesis", "hodl", "blockchain",
        "private", "key", "crack", "treasure", "gold", "mine", "seed", "master", "alpha", "beta"]
SUFFIX = ["", "15", "14", "13", "2015", "2014", "2013", "1", "123", "007", "140", "1000", "!"]
phrases = set()
for w in CORE:
    for suf in SUFFIX:
        phrases.add(w + suf); phrases.add((w + " " + suf).strip()); phrases.add(w.capitalize() + suf); phrases.add(w.upper() + suf)
    for num in range(100):
        phrases.add(f"{w}{num}")
for a in CORE[:10]:
    for b in CORE[:10]:
        if a != b: phrases.add(f"{a} {b}")
t1 = time.time(); hits_phr = []
for phrase in phrases:
    def gen(phrase=phrase):
        for i in range(12):
            yield int.from_bytes(hashlib.sha256(f"{phrase}:{i}".encode()).digest(), "big")
    lo, hi = check_both_masks(gen())
    if lo: hits_phr.append({"phrase": phrase, "side": "low"})
    if hi: hits_phr.append({"phrase": phrase, "side": "high"})
results["expanded_phrases"] = {"phrases_tried": len(phrases), "hits": hits_phr, "runtime_s": round(time.time() - t1, 1)}
print("phrases done", results["expanded_phrases"], flush=True)

out = {"results": results, "runtime_seconds": round(time.time() - t0, 1),
       "interpretation": "hits==[] excludes ONLY these models/spaces; absence is not proof of secure generation."}
Path("research/alpha/round4_summary.json").write_text(json.dumps(out, indent=2))
print(json.dumps(out, indent=2))
