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

# Known keys 1..12 are the publicly validated solved keys (Alpha TASK-003 pinned
# dataset). Values are int(privkey,16) from the CSV: the CSV strings "15" and
# "31" are HEX, i.e. 21 and 49 decimal. Assert the expected bit length so a
# decimal/hex transcription error cannot silently poison a run again.
KNOWN = {1: 1, 2: 3, 3: 7, 4: 8, 5: 0x15, 6: 0x31, 7: 0x4C, 8: 0xE0, 9: 0x1D3,
         10: 0x202, 11: 0x483, 12: 0xA7B}
assert all(k.bit_length() == n for n, k in KNOWN.items()), "KNOWN key bit-length mismatch"
TARGETS = {n: KNOWN[n] for n in range(2, 13)}
def mask(s, n): return (1 << (n - 1)) | (s % (1 << (n - 1))) if n >= 2 else 1

SEEDS = list(range(200000)) + list(range(1420070400, 1421345235))  # 2015-01-01T00:00Z .. 2015-01-15T18:07:14Z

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

out = {"known_puzzles": list(range(1, 13)),
       "known_keys_hex": {str(n): hex(k) for n, k in KNOWN.items()},
       "constant_check": "all known keys satisfy bit_length(k)==n; the CSV privkey column is hexadecimal, so 0x15=21 and 0x31=49",
       "correction_note": "Corrected rerun: the first 2026-12-10 run read CSV hex strings '15'/'31' as decimal and could not match #5/#6. See research/alpha/report_task006_correction.json.",
       "low_bit_model": "k_n = 2^(n-1) | (s_n mod 2^(n-1))",
       "seed_space": "0..199999 + unix 1420070400..1421345234 (2015-01-01T00:00:00Z..2015-01-15T18:07:14Z)",
       "results": results, "runtime_seconds": round(time.time() - t0, 1),
       "interpretation": "hits==[] excludes ONLY these models/spaces; absence is not proof of secure generation."}
Path("research/alpha/seedattack_summary.json").write_text(json.dumps(out, indent=2))
print(json.dumps(out, indent=2))
