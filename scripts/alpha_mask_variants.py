#!/usr/bin/env python3
"""Alpha attack round 2b: close the masking-side gap and test weak brainwallet cascades.

Round 1 (TASK-006) tested only the LOW-BIT mask model for Java Random and
SHA256 hash-counter families. This script runs BOTH masking interpretations:

  low  : k_n = 2^(n-1) | (s_n mod 2^(n-1))
  high : k_n = 2^(n-1) | (top n-1 bits of s_n)

for the same pre-registered seed spaces, plus a small pre-registered brainwallet
dictionary (single SHA256 and double SHA256 of common phrases).

Exact-match criterion: puzzles 2..12 must ALL match from one seed/stream. A hit
is escalated and must then reproduce all 83 known keys before any claim.

Output: research/alpha/mask_variants.json.
"""
import hashlib
import json
import random
import time
from pathlib import Path

# Known keys 1..12 are int(privkey,16) from the pinned CSV: "15" and "31" are
# HEX, i.e. 21 and 49 decimal. The bit-length assertion catches transcription
# errors such as reading those strings as decimal.
KNOWN = {1: 1, 2: 3, 3: 7, 4: 8, 5: 0x15, 6: 0x31, 7: 0x4C, 8: 0xE0, 9: 0x1D3,
         10: 0x202, 11: 0x483, 12: 0xA7B}
assert all(k.bit_length() == n for n, k in KNOWN.items()), "KNOWN key bit-length mismatch"
TARGETS = {n: KNOWN[n] for n in range(2, 13)}
# 200,000 small integers plus hourly Unix timestamps 2015-01-01T00:00:00Z
# through 2015-01-15T18:07:14Z (range end exclusive).
LOW_SEEDS = list(range(200000)) + list(range(1420070400, 1421345235))
HASH_SEEDS = [str(s) for s in LOW_SEEDS]


def mask_low(s, n):
    return 1 if n == 1 else (1 << (n - 1)) | (s % (1 << (n - 1)))


def mask_high(s, n):
    if n == 1:
        return 1
    k = n - 1
    return (1 << k) | ((s >> (256 - k)) & ((1 << k) - 1))


class JavaRandom:
    def __init__(self, seed):
        self.s = (seed ^ 0x5DEECE66D) & ((1 << 48) - 1)

    def next(self, bits):
        self.s = (self.s * 25214903917 + 11) & ((1 << 48) - 1)
        return self.s >> (48 - bits)

    def next_long_u64(self):
        return ((self.next(32) << 32) | self.next(32)) & ((1 << 64) - 1)


def mt_stream(seed):
    rng = random.Random(seed)
    for _ in range(12):
        yield rng.getrandbits(256)


def java_stream(seed):
    r = JavaRandom(seed)
    for _ in range(12):
        s = 0
        for _ in range(4):
            s = (s << 64) | r.next_long_u64()
        yield s


def hash_stream(seed, mode):
    for i in range(12):
        data = f"{seed}:{i}".encode() if mode == "s:i" else f"{i}:{seed}".encode()
        yield int.from_bytes(hashlib.sha256(data).digest(), "big")


def check_stream(stream, mask):
    for n, s in enumerate(stream, start=1):
        if n >= 2 and mask(s, n) != TARGETS[n]:
            return False
    return True


def scan_family(name, stream_factory, mask, seeds):
    hits = []
    for seed in seeds:
        if check_stream(stream_factory(seed), mask):
            hits.append(seed)
            print(f"HIT {name} {mask.__name__} {seed}", flush=True)
    return {"hits": hits, "seeds_tried": len(seeds)}


def main():
    t0 = time.time()
    results = {}

    # 1) Python MT19937, both masks
    for mask in (mask_low, mask_high):
        t = time.time()
        results[f"python_mt19937_{mask.__name__}"] = scan_family(
            "python_mt19937", mt_stream, mask, LOW_SEEDS)
        results[f"python_mt19937_{mask.__name__}"]["runtime_s"] = round(time.time() - t, 1)
        print("python", mask.__name__, "done", results[f"python_mt19937_{mask.__name__}"]["runtime_s"], "s", flush=True)

    # 2) Java Random, both masks
    for mask in (mask_low, mask_high):
        t = time.time()
        results[f"java_random_{mask.__name__}"] = scan_family(
            "java_random", java_stream, mask, LOW_SEEDS)
        results[f"java_random_{mask.__name__}"]["runtime_s"] = round(time.time() - t, 1)
        print("java", mask.__name__, "done", results[f"java_random_{mask.__name__}"]["runtime_s"], "s", flush=True)

    # 3) SHA256 hash-counter, both orderings and both masks
    for mode in ("s:i", "i:s"):
        for mask in (mask_low, mask_high):
            t = time.time()
            key = f"hash_counter_{mode}_{mask.__name__}"
            results[key] = scan_family(
                key, lambda seed, m=mode: hash_stream(seed, m), mask, HASH_SEEDS)
            results[key]["runtime_s"] = round(time.time() - t, 1)
            print(key, "done", results[key]["runtime_s"], "s", flush=True)

    # 4) Brainwallet dictionary: single/double SHA256(passphrase), both masks
    phrases = [
        "bitcoin", "Bitcoin", "BITCOIN", "password", "Password", "123456", "12345678",
        "qwerty", "letmein", "satoshi", "Satoshi", "nakamoto", "bitcoin puzzle",
        "bitcoinpuzzle", "bitcoin-puzzle", "1000btc", "1000btc-crack", "1000 BTC",
        "puzzle", "Puzzle", "crack", "crackme", "privatekey", "private key",
        "secret", "Secret", "mysecret", "test", "Test", "hello", "hello world",
        "bitcoin is awesome", "to the moon", "hodl", "HODL", "genesis", "Genesis",
        "blockchain", "crypto", "cryptocurrency", "wallet", "brainwallet",
        "satoshi nakamoto", "Satoshinakamoto", "correct horse battery staple",
        "the quick brown fox jumps over the lazy dog", "abcd1234", "abc123",
        "bitcoin2015", "bitcoin2014", "bitcoin2013", "2015", "2014", "2013",
        "january2015", "January2015", "01012015", "2015-01-15", "block339085",
        "339085", "1000", "1000btc", "puzzle140", "140", "bitcoin puzzle 2015",
    ]
    # A brainwallet gives ONE candidate key, not a stream. A single masked match
    # is expected noise (puzzle #2 matches with probability 1/2), so only count
    # them; a real hit must match the whole cascade.
    brain_counts = {n: 0 for n in range(2, 13)}
    multi_match = 0
    for phrase in phrases:
        b = hashlib.sha256(phrase.encode()).digest()
        b2 = hashlib.sha256(b).digest()
        for label, raw in (("sha256", b), ("sha256d", b2)):
            s = int.from_bytes(raw, "big")
            for side, mask in (("low", mask_low), ("high", mask_high)):
                matched = 0
                for n in range(2, 13):
                    if mask(s, n) == KNOWN[n]:
                        brain_counts[n] += 1
                        matched += 1
                if matched > 1:
                    multi_match += 1
    # Phrase-counter cascades: s_n = SHA256(phrase:n) / SHA256(n:phrase), both masks.
    phrase_cascade_hits = []
    for phrase in phrases:
        for mode in ("p:i", "i:p"):
            for side, mask in (("low", mask_low), ("high", mask_high)):
                ok = True
                for n in range(2, 13):
                    i = n - 1
                    data = f"{phrase}:{i}".encode() if mode == "p:i" else f"{i}:{phrase}".encode()
                    s = int.from_bytes(hashlib.sha256(data).digest(), "big")
                    if mask(s, n) != KNOWN[n]:
                        ok = False
                        break
                if ok:
                    phrase_cascade_hits.append({"phrase": phrase, "mode": mode, "side": side})
    results["brainwallet_dictionary"] = {
        "phrases_tried": len(phrases),
        "single_key_match_counts_by_puzzle": brain_counts,
        "candidates_matching_more_than_one_puzzle": multi_match,
        "expected_chance_rate_per_candidate": {n: f"1/{2 ** (n - 1)}" for n in range(2, 13)},
        "single_match_note": "Single masked matches occur at chance rates (e.g. 50% for puzzle #2) and are not hits; only a full #2..#12 cascade counts.",
        "phrase_counter_cascade_hits": phrase_cascade_hits,
        "model": "SHA256(passphrase) / SHA256(SHA256(passphrase)) per puzzle; phrase-counter cascades SHA256(phrase:i) and SHA256(i:phrase), both masks",
    }

    out = {
        "known_puzzles": list(range(1, 13)),
        "low_bit_model": "k_n = 2^(n-1) | (s_n mod 2^(n-1))",
        "high_bit_model": "k_n = 2^(n-1) | top(n-1) bits of s_n",
        "seed_space": "int 0..199999 + unix 1420070400..1421345234 (2015-01-01T00:00:00Z..2015-01-15T18:07:14Z)",
        "results": results,
        "runtime_seconds": round(time.time() - t0, 1),
        "interpretation": "hits==[] excludes ONLY these models/spaces/sides; absence is not proof of secure generation.",
    }
    Path("research/alpha/mask_variants.json").write_text(json.dumps(out, indent=2))
    print(json.dumps(out, indent=2))


if __name__ == "__main__":
    main()
