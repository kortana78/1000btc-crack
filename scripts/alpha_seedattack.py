#!/usr/bin/env python3
"""Alpha attack round 1b: bounded seed attacks (pre-registered spaces).
Families (all with LOW-BIT mask model k_n = 2^(n-1) | (s_n mod 2^(n-1)), exact match on puzzles 1..12):
  A) Java Random (48-bit LCG): s_n = 4x nextLong() concatenated (256-bit), seeds = 0..199999 + 2015-01-01..2015-01-15 unix timestamps.
  B) Hash-counter custom script: s_i = SHA256(f"{secret}:{i}") and SHA256(f"{i}:{secret}"), i = n-1 (0-based), same seed spaces as decimal strings.
Known keys 1..12 are the publicly validated solved keys (Alpha TASK-003 pinned dataset).
Output: research/alpha/seedattack_summary.json. Negatives exclude ONLY these spaces/models.
"""
import hashlib, json, time
from pathlib import Path

KNOWN = {1:1, 2:3, 3:7, 4:8, 5:15, 6:31, 7:0x4c, 8:0xe0, 9:0x1d3, 10:0x202, 11:0x483, 12:0xa7b}
def mask(s, n): return (1 << (n - 1)) | (s % (1 << (n - 1))) if n >= 2 else 1

SEEDS = list(range(200000)) + list(range(1420070400, 1421345235))  # 2015-01-01 .. block339085 ts

# --- A) Java Random ---
class JavaRandom:
    def __init__(self, seed):
        self.s = (seed ^ 0x5DEECE66D) & ((1 << 48) - 1)
    def next(self, bits):
        self.s = (self.s * 25214903917 + 11) & ((1 << 48) - 1)
        return self.s >> (48 - bits)
    def next_long_u64(self):
        return ((self.next(32) << 32) | self.next(32)) & ((1 << 64) - 1)

def java_match(seed):
    r = JavaRandom(seed)
    for n in range(1, 13):
        s = 0
        for _ in range(4): s = (s << 64) | r.next_long_u64()
        if mask(s, n) != KNOWN[n]: return False
    return True

# --- B) hash-counter ---
def hash_match(secret_str, mode):
    for n in range(1, 13):
        i = n - 1
        data = f"{secret_str}:{i}".encode() if mode == "s:i" else f"{i}:{secret_str}".encode()
        s = int.from_bytes(hashlib.sha256(data).digest(), "big")
        if mask(s, n) != KNOWN[n]: return False
    return True

t0 = time.time(); results = {}
hits = [sd for sd in SEEDS if java_match(sd)]
results["java_random"] = {"seeds_tried": len(SEEDS), "hits": hits, "model": "4xnextLong concat, low-bit mask, puzzles1..12"}
print("java done", len(hits), round(time.time() - t0, 1), "s", flush=True)
for mode in ("s:i", "i:s"):
    t1 = time.time()
    h = [sd for sd in SEEDS if hash_match(str(sd), mode)]
    results[f"hash_counter_{mode}"] = {"seeds_tried": len(SEEDS), "hits": h, "model": f"SHA256(secret:{mode}index), low-bit mask, puzzles1..12"}
    print(mode, "done", len(h), round(time.time() - t1, 1), "s", flush=True)

out = {"known_puzzles": list(range(1, 13)), "seed_space": "0..199999 + unix 1420070400..1421345234 (2015-01-01..2015-01-15T11:07Z)",
       "results": results, "runtime_seconds": round(time.time() - t0, 1),
       "interpretation": "hits==[] excludes ONLY these models/spaces; absence is not proof of secure generation."}
Path("research/alpha/seedattack_summary.json").write_text(json.dumps(out, indent=2))
print(json.dumps(out, indent=2))
