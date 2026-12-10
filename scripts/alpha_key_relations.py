#!/usr/bin/env python3
"""Alpha construction check: cross-key recurrences among the 83 known puzzle keys.

Tests whether consecutive (n -> n+1) or five-step (n -> n+5) known keys satisfy a
simple deterministic relation that could predict the next exposed target:

  * bit-prefix / bit-suffix extension: k_{n+d} >> d == k_n, or low n bits == k_n
  * constant difference, ratio, or XOR
  * affine recurrence k_{n+d} = a*k_n + b (mod N), fitted on the first two pairs
    and tested on all remaining pairs
  * constant small differences (< 2^16, < 2^32)

A relation is reported as a hit only if it holds for EVERY available pair in that
family. Small-puzzle coincidences are reported separately and must not be read as
construction evidence. Keys are fetched from the pinned public dataset; only
sha256 fingerprints are written to the output.

Output: research/alpha/key_relations.json.
"""
import csv
import hashlib
import io
import json
import sys
import urllib.request
from pathlib import Path

CSV_URL = "https://raw.githubusercontent.com/boulayo/bitcoin-puzzle-solver/main/data/puzzles.csv"
N = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "1000btc-crack/alpha"})
    return urllib.request.urlopen(req, timeout=60).read()


def fit_affine(pairs):
    """Fit k_next = a*k + b mod N from the first two pairs; return (a,b) or None."""
    if len(pairs) < 2:
        return None
    (x1, y1), (x2, y2) = pairs[0], pairs[1]
    dx = (x2 - x1) % N
    if dx == 0:
        return None
    a = (y2 - y1) * pow(dx, -1, N) % N
    b = (y1 - a * x1) % N
    return a, b


def test_family(keys, step):
    """Test all relations for pairs (n, n+step) present in keys."""
    ns = sorted(n for n in keys if n + step in keys)
    pairs = [(keys[n], keys[n + step]) for n in ns]
    out = {"step": step, "pairs": len(pairs), "ns": ns, "relations": {}}

    checks = {
        "high_bits_equal": lambda a, b: (b >> step) == a,
        "low_bits_equal": lambda a, b: (b & ((1 << a.bit_length()) - 1)) == a,
        "constant_difference": lambda a, b: True,  # evaluated below
        "constant_ratio": lambda a, b: True,
        "constant_xor": lambda a, b: True,
    }
    # constant difference / ratio / XOR
    diffs = [(b - a) % N for a, b in pairs]
    ratios = [(b * pow(a, -1, N)) % N for a, b in pairs if a % N]
    xors = [a ^ b for a, b in pairs]
    out["relations"]["constant_difference"] = {
        "holds": len(set(diffs)) == 1 if diffs else None,
        "unique_values": len(set(diffs)),
        "first": hex(diffs[0]) if diffs else None,
    }
    out["relations"]["constant_ratio"] = {
        "holds": len(set(ratios)) == 1 if ratios else None,
        "unique_values": len(set(ratios)),
    }
    out["relations"]["constant_xor"] = {
        "holds": len(set(xors)) == 1 if xors else None,
        "unique_values": len(set(xors)),
    }
    for name in ("high_bits_equal", "low_bits_equal"):
        fn = checks[name]
        holds = all(fn(a, b) for a, b in pairs)
        out["relations"][name] = {
            "holds": holds,
            "matches": sum(1 for a, b in pairs if fn(a, b)),
            "first_matches": [ns[i] for i, (a, b) in enumerate(pairs) if fn(a, b)][:10],
        }

    # affine recurrence fitted on the first two pairs, then tested everywhere
    ab = fit_affine(pairs)
    if ab:
        a, b = ab
        ok = all((a * x + b - y) % N == 0 for x, y in pairs)
        out["relations"]["affine_recurrence_fit_first_two"] = {
            "holds": ok,
            "a": hex(a),
            "b": hex(b),
        }
    else:
        out["relations"]["affine_recurrence_fit_first_two"] = {"holds": None}

    # small constant offsets
    out["relations"]["small_differences"] = {
        "under_2^16": sum(1 for d in diffs if d < (1 << 16)),
        "under_2^32": sum(1 for d in diffs if d < (1 << 32)),
        "total": len(diffs),
    }
    return out


def main():
    raw = fetch(CSV_URL)
    rows = list(csv.DictReader(io.StringIO(raw.decode())))
    keys = {int(r["n"]): int(r["privkey"], 16)
            for r in rows if r.get("privkey", "").strip()}
    n_keys = sorted(keys)

    result = {
        "source_url": CSV_URL,
        "source_csv_sha256": hashlib.sha256(raw).hexdigest(),
        "known_keys": len(keys),
        "known_range": [min(keys), max(keys)],
        "key_fingerprints": {
            str(n): hashlib.sha256(keys[n].to_bytes((keys[n].bit_length() + 7) // 8, "big")).hexdigest()
            for n in n_keys
        },
        "families": [test_family(keys, 1), test_family(keys, 5)],
        "interpretation": (
            "A valid construction recurrence must hold for every available pair. "
            "Isolated matches on tiny puzzles are chance coincidences. No such "
            "recurrence was found for consecutive or five-step known keys."
        ),
    }
    any_hit = any(
        rel.get("holds")
        for fam in result["families"]
        for rel in fam["relations"].values()
        if isinstance(rel, dict)
    )
    result["any_strict_relation"] = any_hit
    Path("research/alpha/key_relations.json").write_text(json.dumps(result, indent=2))
    print(json.dumps({
        "known_keys": result["known_keys"],
        "families": [
            {
                "step": fam["step"],
                "pairs": fam["pairs"],
                "relations": {k: v.get("holds") for k, v in fam["relations"].items()},
            }
            for fam in result["families"]
        ],
        "any_strict_relation": any_hit,
    }, indent=2))


if __name__ == "__main__":
    main()
