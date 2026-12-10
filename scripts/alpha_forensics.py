#!/usr/bin/env python3
"""Alpha (Generator Forensics) — independent audit of the public Bitcoin Puzzle dataset.

Downloads the pinned public dataset (boulayo/bitcoin-puzzle-solver data/puzzles.csv),
then WITHOUT trusting it:
  1. checks every solved key lies in [2^(n-1), 2^n)
  2. re-derives the compressed public key from each solved private key (secp256k1)
  3. re-derives the P2PKH address from each public key (given or derived)
  4. analyses recovered-key statistics (normalised positions, bit balance, lag-1 correlation)
  5. tests the sequential-counter source model (s_i = A + index, low-bit masking)
  6. bounded Python-MT19937 seed search (small ints + 2015-01-15 timestamps, low-bit mask)

Outputs research/alpha/audit_summary.json and research/alpha/puzzles_audit.csv
(the CSV stores sha256 of each known key, NOT the keys themselves).

Usage: python scripts/alpha_forensics.py [--csv PATH] [--seed-limit N]
"""
import argparse, csv, hashlib, json, random, statistics, sys, time, urllib.request
from pathlib import Path

SOURCE_URL = "https://raw.githubusercontent.com/boulayo/bitcoin-puzzle-solver/main/data/puzzles.csv"
P = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEFFFFFC2F
N = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141
GX = 0x79BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798
GY = 0x483ADA7726A3C4655DA4FBFC0E1108A8FD17B448A68554199C47D08FFB10D4B8

def add(a, b):
    if a is None: return b
    if b is None: return a
    x1, y1 = a; x2, y2 = b
    if x1 == x2 and (y1 + y2) % P == 0: return None
    lam = ((3 * x1 * x1) * pow(2 * y1, -1, P)) % P if a == b else ((y2 - y1) * pow(x2 - x1, -1, P)) % P
    x3 = (lam * lam - x1 - x2) % P
    return (x3, (lam * (x1 - x3) - y1) % P)

def mul(k):
    r, a = None, (GX, GY)
    while k:
        if k & 1: r = add(r, a)
        a = add(a, a); k >>= 1
    return r

def compressed(k):
    x, y = mul(k)
    return bytes([2 | (y & 1)]) + x.to_bytes(32, "big")

def hash160(b): return hashlib.new("ripemd160", hashlib.sha256(b).digest()).digest()

B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrst15989A"[:58]  # placeholder replaced below
B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"
def b58check(payload):
    chk = hashlib.sha256(hashlib.sha256(payload).digest()).digest()[:4]
    data = payload + chk
    n = int.from_bytes(data, "big"); out = ""
    while n: n, r = divmod(n, 58); out = B58[r] + out
    pad = len(data) - len(data.lstrip(b"\x00"))
    return "1" * pad + out

def address_of_pubkey(pub_bytes): return b58check(b"\x00" + hash160(pub_bytes))

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--csv", default=None, help="local puzzles.csv (else download pinned source)")
    ap.add_argument("--seed-limit", type=int, default=50000)
    args = ap.parse_args()
    t0 = time.time()
    if args.csv:
        raw = Path(args.csv).read_bytes()
    else:
        raw = urllib.request.urlopen(SOURCE_URL, timeout=60).read()
    source_sha = hashlib.sha256(raw).hexdigest()
    rows = list(csv.DictReader(raw.decode().splitlines()))
    problems, audit, solved = [], [], {}
    exposed_unsolved = []
    for r in rows:
        n = int(r["n"]); addr = r["address"].strip(); pub = r["pubkey"].strip().lower(); priv = r["privkey"].strip().lower()
        rec = {"n": n, "address": addr, "pubkey_in_source": pub or None, "privkey_present": bool(priv),
               "exposure": "EXPOSED" if pub else "HASH_ONLY_OR_UNKNOWN", "range_ok": None,
               "pubkey_derivation_ok": None, "address_derivation_ok": None, "privkey_sha256": None}
        if priv:
            k = int(priv, 16); solved[n] = k
            rec["privkey_sha256"] = hashlib.sha256(k.to_bytes(32, "big")).hexdigest()
            rec["range_ok"] = (1 << (n - 1)) <= k < (1 << n) if n >= 2 else k == 1
            derived = compressed(k).hex()
            rec["pubkey_derivation_ok"] = (derived == pub) if pub else None
            rec["address_derivation_ok"] = (address_of_pubkey(bytes.fromhex(derived)) == addr)
            if not (rec["range_ok"] and rec["pubkey_derivation_ok"] and rec["address_derivation_ok"]):
                problems.append({"n": n, "rec": {kk: rec[kk] for kk in ("range_ok", "pubkey_derivation_ok", "address_derivation_ok")}})
        elif pub:
            exposed_unsolved.append(n)
            rec["address_derivation_ok"] = (address_of_pubkey(bytes.fromhex(pub)) == addr)
            if not rec["address_derivation_ok"]: problems.append({"n": n, "rec": {"address_derivation_ok": False}})
        audit.append(rec)

    # --- statistics on recovered keys ---
    us = {n: (k - (1 << (n - 1))) / (1 << (n - 1)) for n, k in solved.items() if n >= 2}
    vals = list(us.values())
    pairs = [(us[n], us[n + 1]) for n in sorted(us) if n + 1 in us]
    lag1 = None
    if len(pairs) > 3:
        mx = statistics.mean([a for a, _ in pairs]); my = statistics.mean([b for _, b in pairs])
        num = sum((a - mx) * (b - my) for a, b in pairs)
        den = (sum((a - mx) ** 2 for a, _ in pairs) * sum((b - my) ** 2 for _, b in pairs)) ** 0.5
        lag1 = num / den if den else None
    pop_frac = []
    for n, k in solved.items():
        if n >= 8: pop_frac.append(bin(k - (1 << (n - 1))).count("1") / (n - 1))
    srt = sorted(vals); ks_d = max(max(abs((i + 1) / len(srt) - v), abs(v - i / len(srt))) for i, v in enumerate(srt)) if srt else None

    # --- sequential-counter source model: s_i = A + idx, k_i = 2^(i-1) | (s_i mod 2^(i-1)) ---
    counter = {"consistent": None, "first_failure": None}
    cons_ns = sorted(solved)
    failed = False
    for ii, i in enumerate(cons_ns):
        if failed: break
        wi = solved[i] - (1 << (i - 1)) if i >= 2 else 0
        for j in cons_ns[ii + 1:]:
            wj = solved[j] - (1 << (j - 1)) if j >= 2 else 0
            if i >= 2 and ((wi + (j - i)) % (1 << (i - 1))) != (wj % (1 << (i - 1))):
                counter = {"consistent": False, "first_failure": {"i": i, "j": j}}; failed = True; break
    if not failed: counter["consistent"] = True

    # --- bounded MT19937 seed search (Python random, low-bit mask model) ---
    targets = {n: solved[n] for n in range(2, 13) if n in solved}
    def mt_match(seed):
        rng = random.Random(seed)
        for n in range(2, 13):
            s = rng.getrandbits(256)  # puzzle 1 consumes first draw (mask has 0 bits)
            if n in targets and ((1 << (n - 1)) | (s % (1 << (n - 1)))) != targets[n]: return False
            if n not in targets: continue
        return True
    hits, tried = [], 0
    seeds = list(range(args.seed_limit)) + list(range(1421270400, 1421356800))  # small ints + 2015-01-15 UTC day
    for sd in seeds:
        tried += 1
        if mt_match(sd): hits.append(sd)
    summary = {
        "source_url": SOURCE_URL, "source_csv_sha256": source_sha, "generated_unix": int(t0),
        "rows": len(rows), "solved_count": len(solved), "solved_ns": sorted(solved),
        "exposed_unsolved_ns": exposed_unsolved,
        "validation_problems": problems,
        "all_solved_range_ok": all(a["range_ok"] for a in audit if a["privkey_present"]),
        "all_solved_pubkey_ok": all(a["pubkey_derivation_ok"] for a in audit if a["privkey_present"] and a["pubkey_in_source"]),
        "all_solved_address_ok": all(a["address_derivation_ok"] for a in audit if a["privkey_present"]),
        "all_exposed_address_ok": all(a["address_derivation_ok"] for a in audit if a["pubkey_in_source"]),
        "stats": {"normalised_mean": statistics.mean(vals) if vals else None,
                  "normalised_variance": statistics.pvariance(vals) if len(vals) > 1 else None,
                  "ks_D_vs_uniform": ks_d, "lower_bit_ones_fraction_mean": statistics.mean(pop_frac) if pop_frac else None,
                  "lag1_correlation_consecutive": lag1, "lag1_pairs": len(pairs)},
        "counter_model": counter,
        "mt19937_seed_search": {"model": "random.Random(seed).getrandbits(256), low-bit mask, puzzles 2..12",
                                "seeds_tried": tried, "hits": hits,
                                "meaning": "hits==[] excludes ONLY this bounded seed space/model; absence is not proof of secure generation"},
        "runtime_seconds": round(time.time() - t0, 2),
    }
    outdir = Path("research/alpha"); outdir.mkdir(parents=True, exist_ok=True)
    (outdir / "audit_summary.json").write_text(json.dumps(summary, indent=2))
    with open(outdir / "puzzles_audit.csv", "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(audit[0].keys())); w.writeheader(); w.writerows(audit)
    print(json.dumps(summary, indent=2))

if __name__ == "__main__": main()
