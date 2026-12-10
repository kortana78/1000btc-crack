#!/usr/bin/env python3
"""Alpha attack round 2b: version-pinned BIP32 and Electrum v1 weak-seed cascades.

Hypothesis H-H: the puzzle keys are child keys of a deterministic wallet created
from a weak seed (small integer, date/timestamp, dictionary phrase, or MT19937
output), with the usual puzzle masking applied to force puzzle n into
[2^(n-1), 2^n).

Models (pre-registered before the run):
  * BIP32 private derivation (Bitcoin Core/libsecp256k1 compatible) for paths
      m/0'/i, m/0'/0/i, m/0/i, m/44'/0'/0'/0/i
    and children i=0..12.
  * Electrum 1.x derivation (stretch_key + sequence = SHA256d("i:change:"||mpk))
    for receiving indices 0..12.
  * Masking: low  k_n = 2^(n-1) | (s_n mod 2^(n-1))
             high k_n = 2^(n-1) | top(n-1) bits of s_n
  * Mappings: puzzle n -> child n-2, n-1, or n (all three pre-registered).

A "hit" must match puzzles #2..#12 in one seed/path/mapping/mask combination.
Single-puzzle masked matches are expected by chance (for #2 that is 50%) and
are reported only as calibration, never as hits.

Before the attack the script validates both implementations against the official
BIP32 test vector 1 and the official Electrum old-seed test vector in
tests/test_wallet_vertical.py (seed acb740e4... -> 1FJEEB8... / 1KRW8...).

Output: research/alpha/wallet_cascades.json.
"""
import hashlib
import hmac
import json
import random
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

N = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141
P = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEFFFFFC2F
GX = 0x79BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798
GY = 0x483ADA7726A3C4655DA4FBFC0E1108A8FD17B448A68554199C47D08FFB10D4B8

# Known keys 1..12 are int(privkey,16) from the pinned CSV: "15" and "31" are
# HEX, i.e. 21 and 49 decimal. The bit-length assertion catches transcription
# errors such as reading those strings as decimal.
KNOWN = {1: 1, 2: 3, 3: 7, 4: 8, 5: 0x15, 6: 0x31, 7: 0x4C, 8: 0xE0, 9: 0x1D3,
         10: 0x202, 11: 0x483, 12: 0xA7B}
assert all(k.bit_length() == n for n, k in KNOWN.items()), "KNOWN key bit-length mismatch"
TARGETS = {n: KNOWN[n] for n in range(2, 13)}

# --- secp256k1 backend -----------------------------------------------------------------
try:
    from coincurve import PrivateKey as _CCPrivateKey

    EC_BACKEND = "coincurve"

    def pubkey_bytes(secret, compressed=True):
        return _CCPrivateKey(secret.to_bytes(32, "big")).public_key.format(compressed=compressed)
except Exception:
    EC_BACKEND = "python-affine"

    def _inv(a, m):
        return pow(a, -1, m)

    def _point_add(a, b):
        if a is None:
            return b
        if b is None:
            return a
        x1, y1 = a
        x2, y2 = b
        if x1 == x2 and (y1 + y2) % P == 0:
            return None
        if a == b:
            lam = (3 * x1 * x1) * _inv(2 * y1, P) % P
        else:
            lam = (y2 - y1) * _inv(x2 - x1, P) % P
        x3 = (lam * lam - x1 - x2) % P
        return x3, (lam * (x1 - x3) - y1) % P

    def _point_mul(k):
        result, addend = None, (GX, GY)
        while k:
            if k & 1:
                result = _point_add(result, addend)
            addend = _point_add(addend, addend)
            k >>= 1
        return result

    def pubkey_bytes(secret, compressed=True):
        x, y = _point_mul(secret)
        if compressed:
            return bytes([2 | (y & 1)]) + x.to_bytes(32, "big")
        return b"\x04" + x.to_bytes(32, "big") + y.to_bytes(32, "big")


def sha256(b):
    return hashlib.sha256(b).digest()


def sha256d(b):
    return sha256(sha256(b))


def ripemd160(b):
    return hashlib.new("ripemd160", b).digest()


def hash160(b):
    return ripemd160(sha256(b))


B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"


def b58encode(raw):
    n = int.from_bytes(raw, "big")
    out = ""
    while n:
        n, r = divmod(n, 58)
        out = B58[r] + out
    pad = 0
    for byte in raw:
        if byte:
            break
        pad += 1
    return "1" * pad + out


def b58check(payload):
    return b58encode(payload + sha256d(payload)[:4])


def p2pkh_address(pubkey):
    return b58check(b"\x00" + hash160(pubkey))


# --- mask models -----------------------------------------------------------------------
def mask_low(s, n):
    return 1 if n == 1 else (1 << (n - 1)) | (s % (1 << (n - 1)))


def mask_high(s, n):
    if n == 1:
        return 1
    k = n - 1
    return (1 << k) | ((s >> (256 - k)) & ((1 << k) - 1))


# --- BIP32 -----------------------------------------------------------------------------
def node_pub(node):
    """Lazily cache the compressed public key of a BIP32 node."""
    if node.get("pub") is None:
        node["pub"] = pubkey_bytes(node["k"], True)
    return node["pub"]


def bip32_master(seed):
    I = hmac.new(b"Bitcoin seed", seed, hashlib.sha512).digest()
    k = int.from_bytes(I[:32], "big")
    if not 1 <= k < N:
        raise ValueError("invalid master key")
    return {"k": k, "c": I[32:], "depth": 0, "parent_fp": b"\x00" * 4,
            "child_num": 0, "pub": None}


def bip32_ckd(node, index):
    if index >= 0x80000000:
        data = b"\x00" + node["k"].to_bytes(32, "big") + index.to_bytes(4, "big")
        parent_pub = None
    else:
        parent_pub = node_pub(node)
        data = parent_pub + index.to_bytes(4, "big")
    I = hmac.new(node["c"], data, hashlib.sha512).digest()
    child = (node["k"] + int.from_bytes(I[:32], "big")) % N
    if child == 0:
        raise ValueError("invalid child key")
    if parent_pub is None:
        parent_pub = node_pub(node)
    return {
        "k": child,
        "c": I[32:],
        "depth": node["depth"] + 1,
        "parent_fp": hash160(parent_pub)[:4],
        "child_num": index,
        "pub": None,
    }


def parse_path(path):
    parts = path.split("/")
    if parts[0] != "m":
        raise ValueError("path must start with m")
    out = []
    for part in parts[1:]:
        hardened = part.endswith("'") or part.endswith("h")
        index = int(part.rstrip("'h"))
        out.append(index + (0x80000000 if hardened else 0))
    return out


def bip32_derive(node, path):
    for index in parse_path(path):
        node = bip32_ckd(node, index)
    return node


def bip32_serialize(node, private=True):
    version = 0x0488ADE4 if private else 0x0488B21E
    if private:
        keydata = b"\x00" + node["k"].to_bytes(32, "big")
    else:
        keydata = node_pub(node)
    payload = (
        version.to_bytes(4, "big")
        + bytes([node["depth"]])
        + node["parent_fp"]
        + node["child_num"].to_bytes(4, "big")
        + node["c"]
        + keydata
    )
    return b58check(payload)


BIP32_VECTORS = [
    ("m", "xprv9s21ZrQH143K3QTDL4LXw2F7HEK3wJUD2nW2nRk4stbPy6cq3jPPqjiChkVvvNKmPGJxWUtg6LnF5kejMRNNU3TGtRBeJgk33yuGBxrMPHi",
     "xpub661MyMwAqRbcFtXgS5sYJABqqG9YLmC4Q1Rdap9gSE8NqtwybGhePY2gZ29ESFjqJoCu1Rupje8YtGqsefD265TMg7usUDFdp6W1EGMcet8"),
    ("m/0'", "xprv9uHRZZhk6KAJC1avXpDAp4MDc3sQKNxDiPvvkX8Br5ngLNv1TxvUxt4cV1rGL5hj6KCesnDYUhd7oWgT11eZG7XnxHrnYeSvkzY7d2bhkJ7",
     "xpub68Gmy5EdvgibQVfPdqkBBCHxA5htiqg55crXYuXoQRKfDBFA1WEjWgP6LHhwBZeNK1VTsfTFUHCdrfp1bgwQ9xv5ski8PX9rL2dZXvgGDnw"),
    ("m/0'/1", "xprv9wTYmMFdV23N2TdNG573QoEsfRrWKQgWeibmLntzniatZvR9BmLnvSxqu53Kw1UmYPxLgboyZQaXwTCg8MSY3H2EU4pWcQDnRnrVA1xe8fs",
     "xpub6ASuArnXKPbfEwhqN6e3mwBcDTgzisQN1wXN9BJcM47sSikHjJf3UFHKkNAWbWMiGj7Wf5uMash7SyYq527Hqck2AxYysAA7xmALppuCkwQ"),
    ("m/0'/1/2'", "xprv9z4pot5VBttmtdRTWfWQmoH1taj2axGVzFqSb8C9xaxKymcFzXBDptWmT7FwuEzG3ryjH4ktypQSAewRiNMjANTtpgP4mLTj34bhnZX7UiM",
     "xpub6D4BDPcP2GT577Vvch3R8wDkScZWzQzMMUm3PWbmWvVJrZwQY4VUNgqFJPMM3No2dFDFGTsxxpG5uJh7n7epu4trkrX7x7DogT5Uv6fcLW5"),
    ("m/0'/1/2'/2", "xprvA2JDeKCSNNZky6uBCviVfJSKyQ1mDYahRjijr5idH2WwLsEd4Hsb2Tyh8RfQMuPh7f7RtyzTtdrbdqqsunu5Mm3wDvUAKRHSC34sJ7in334",
     "xpub6FHa3pjLCk84BayeJxFW2SP4XRrFd1JYnxeLeU8EqN3vDfZmbqBqaGJAyiLjTAwm6ZLRQUMv1ZACTj37sR62cfN7fe5JnJ7dh8zL4fiyLHV"),
    ("m/0'/1/2'/2/1000000000", "xprvA41z7zogVVwxVSgdKUHDy1SKmdb533PjDz7J6N6mV6uS3ze1ai8FHa8kmHScGpWmj4WggLyQjgPie1rFSruoUihUZREPSL39UNdE3BBDu76",
     "xpub6H1LXWLaKsWFhvm6RVpEL9P4KfRZSW7abD2ttkWP3SSQvnyA8FSVqNTEcYFgJS2UaFcxupHiYkro49S8yGasTvXEYBVPamhGW6cFJodrTHy"),
]


def validate_bip32():
    master = bip32_master(bytes.fromhex("000102030405060708090a0b0c0d0e0f"))
    rows = []
    ok = True
    for path, expected_xprv, expected_xpub in BIP32_VECTORS:
        node = bip32_derive(master, path)
        got_xprv = bip32_serialize(node, True)
        got_xpub = bip32_serialize(node, False)
        match = got_xprv == expected_xprv and got_xpub == expected_xpub
        ok = ok and match
        rows.append({"path": path, "match": match})
    return {"ok": ok, "vectors": rows,
            "source": "BIP-0032 test vector 1 (seed 000102030405060708090a0b0c0d0e0f)"}


# --- Electrum 1.x ----------------------------------------------------------------------
def electrum_stretch(seed_bytes):
    oldseed = seed_bytes
    seed = seed_bytes
    for _ in range(100000):
        seed = sha256(seed + oldseed)
    return int.from_bytes(seed, "big")


def electrum_master(seed_bytes):
    # Electrum 1.x stores the seed as a 32-character hex string and stretches
    # the ASCII characters, not the decoded bytes (Old_KeyStore.stretch_key).
    secexp = electrum_stretch(seed_bytes.hex().encode("ascii")) % N
    if secexp == 0:
        raise ValueError("invalid electrum master key")
    uncompressed = pubkey_bytes(secexp, False)
    return secexp, uncompressed[1:]  # mpk is x||y (64 bytes) in Electrum 1.x


def electrum_sequence(mpk, change, index):
    return int.from_bytes(sha256d(f"{index}:{change}:".encode() + mpk), "big")


def electrum_child(secexp, mpk, change, index):
    return (secexp + electrum_sequence(mpk, change, index)) % N


def validate_electrum():
    seed = bytes.fromhex("acb740e454c3134901d7c8f16497cc1c")
    secexp, mpk = electrum_master(seed)
    expected_mpk = ("e9d4b7866dd1e91c862aebf62a49548c7dbf7bcc6e4b7b8c9da820c7737968df"
                    "9c09d5a3e271dc814a29981f81b3faaf2737b551ef5dcc6189cf0f8252c442b3")
    receive_secexp = electrum_child(secexp, mpk, 0, 0)
    receive0 = p2pkh_address(pubkey_bytes(receive_secexp, False))
    change_secexp = electrum_child(secexp, mpk, 1, 0)
    change0 = p2pkh_address(pubkey_bytes(change_secexp, False))
    ok = (
        mpk.hex() == expected_mpk
        and receive0 == "1FJEEB8ihPMbzs2SkLmr37dHyRFzakqUmo"
        and change0 == "1KRW8pH6HFHZh889VDq6fEKvmrsmApwNfe"
    )
    return {
        "ok": ok,
        "master_mpk": mpk.hex(),
        "receiving_0": receive0,
        "change_0": change0,
        "expected": {
            "master_mpk": expected_mpk,
            "receiving_0": "1FJEEB8ihPMbzs2SkLmr37dHyRFzakqUmo",
            "change_0": "1KRW8pH6HFHZh889VDq6fEKvmrsmApwNfe",
        },
        "source": "Electrum tests/test_wallet_vertical.py::test_electrum_seed_old (official old-seed vector)",
    }


# --- weak seed spaces ------------------------------------------------------------------
PHRASES = [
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
    "339085", "1000", "puzzle140", "140", "bitcoin puzzle 2015",
]


def text_sources():
    for i in range(10000):
        yield f"int:{i}", str(i)
    start = datetime(2013, 1, 1, tzinfo=timezone.utc)
    for day in range(1096):
        dt = start + timedelta(days=day)
        for label, value in (
            ("%Y-%m-%d", dt.strftime("%Y-%m-%d")),
            ("%Y%m%d", dt.strftime("%Y%m%d")),
            ("%d/%m/%Y", dt.strftime("%d/%m/%Y")),
            ("unix-midnight", str(int(dt.timestamp()))),
        ):
            yield f"date:{label}:{value}", value
    start = datetime(2014, 12, 1, tzinfo=timezone.utc)
    for hour in range(1489):
        ts = int((start + timedelta(hours=hour)).timestamp())
        yield f"hour:{ts}", str(ts)
    for phrase in PHRASES:
        yield f"phrase:{phrase}", phrase


def bip32_seed_candidates():
    """Raw text seeds (if BIP32-legal length) plus SHA256 / SHA256d preimages."""
    for label, text in text_sources():
        raw = text.encode()
        for variant, seed in (("raw", raw), ("sha256", sha256(raw)), ("sha256d", sha256d(raw))):
            if 16 <= len(seed) <= 64:
                yield f"{label}:{variant}", seed
    for i in range(1000):
        raw = random.Random(i).randbytes(32)
        yield f"mt19937:{i}:randbytes32", raw
        yield f"mt19937:{i}:sha256-randbytes32", sha256(raw)


def electrum_seed_candidates():
    """Bounded weak 128-bit seed space for Electrum 1.x."""
    sources = []
    for i in range(40):
        sources.append((f"int:{i}", str(i).encode()))
    for phrase in PHRASES[:60]:
        sources.append((f"phrase:{phrase}", phrase.encode()))
    start = datetime(2014, 1, 1, tzinfo=timezone.utc)
    for month in range(24):
        dt = start + timedelta(days=31 * month)
        for label, text in (("%Y-%m-%d", dt.strftime("%Y-%m-%d")),
                            ("%Y%m%d", dt.strftime("%Y%m%d"))):
            sources.append((f"date:{label}:{text}", text.encode()))
    for i in range(12):
        sources.append((f"mt19937:{i}:randbytes16", random.Random(i).randbytes(16)))
    for label, raw in sources:
        yield f"{label}:md5", hashlib.md5(raw).digest()
        yield f"{label}:sha256-16", sha256(raw)[:16]


# --- attack ----------------------------------------------------------------------------
BIP32_PATHS = ["m/0'", "m/0'/0", "m/0'/1", "m/0", "m/44'/0'/0'/0", "m/44'/0'/0'/1"]
MAPPINGS = {
    "puzzle=n-2": lambda n: n - 2,
    "puzzle=n-1": lambda n: n - 1,
    "puzzle=n": lambda n: n,
}


def compare_keys(keys, mask, mapping):
    """Return (strict_match, per_puzzle_matches). keys[index] is the child key.

    Every puzzle is checked independently so the reported per-puzzle counts can
    be compared with the chance rate 1/2^(n-1); a strict hit still requires all
    eleven to match in the same seed/path/mapping/mask trial.
    """
    matches = {}
    for n in range(2, 13):
        child = mapping(n)
        if child < 0 or child >= len(keys):
            return False, matches
        if mask(keys[child], n) == TARGETS[n]:
            matches[n] = True
    return len(matches) == 11, matches


def run_bip32():
    t0 = time.time()
    seeds = 0
    strict_hits = []
    single_counts = {n: 0 for n in range(2, 13)}
    for label, seed in bip32_seed_candidates():
        seeds += 1
        if seeds % 5000 == 0:
            print(f"  bip32 seeds {seeds} ({time.time() - t0:.0f}s)", flush=True)
        master = bip32_master(seed)
        for path in BIP32_PATHS:
            parent = bip32_derive(master, path)
            keys = [bip32_ckd(parent, i)["k"] for i in range(13)]
            for mapping_name, mapping in MAPPINGS.items():
                for mask_name, mask in (("low", mask_low), ("high", mask_high)):
                    ok, matches = compare_keys(keys, mask, mapping)
                    for n in matches:
                        single_counts[n] += 1
                    if ok:
                        strict_hits.append({
                            "seed_label": label,
                            "seed_hex": seed.hex(),
                            "path": path,
                            "mapping": mapping_name,
                            "mask": mask_name,
                            "keys": [hex(k) for k in keys],
                        })
    return {
        "seeds_tried": seeds,
        "paths": BIP32_PATHS,
        "mappings": list(MAPPINGS),
        "strict_hits": strict_hits,
        "single_puzzle_match_counts": single_counts,
        "expected_single_match_probability": {n: f"1/{2 ** (n - 1)}" for n in range(2, 13)},
        "runtime_s": round(time.time() - t0, 1),
    }


def run_electrum():
    t0 = time.time()
    seeds = 0
    strict_hits = []
    single_counts = {n: 0 for n in range(2, 13)}
    for label, seed in electrum_seed_candidates():
        seeds += 1
        if seeds % 50 == 0:
            print(f"  electrum seeds {seeds} ({time.time() - t0:.0f}s)", flush=True)
        secexp, mpk = electrum_master(seed)
        chains = {
            0: [electrum_child(secexp, mpk, 0, i) for i in range(13)],
            1: [electrum_child(secexp, mpk, 1, i) for i in range(13)],
        }
        for change, keys in chains.items():
            for mapping_name, mapping in MAPPINGS.items():
                for mask_name, mask in (("low", mask_low), ("high", mask_high)):
                    ok, matches = compare_keys(keys, mask, mapping)
                    for n in matches:
                        single_counts[n] += 1
                    if ok:
                        strict_hits.append({
                            "seed_label": label,
                            "seed_hex": seed.hex(),
                            "change": change,
                            "mapping": mapping_name,
                            "mask": mask_name,
                            "keys": [hex(k) for k in keys],
                        })
    return {
        "seeds_tried": seeds,
        "derivation": "Electrum 1.x stretch_key(100k SHA256) + SHA256d(index:change:||mpk); receiving and change chains",
        "mappings": list(MAPPINGS),
        "strict_hits": strict_hits,
        "single_puzzle_match_counts": single_counts,
        "expected_single_match_probability": {n: f"1/{2 ** (n - 1)}" for n in range(2, 13)},
        "runtime_s": round(time.time() - t0, 1),
    }


def calibration():
    """Negative control: random 32-byte seeds should show chance-rate matches."""
    counts = {n: 0 for n in range(2, 13)}
    trials = 1000
    for _ in range(trials):
        master = bip32_master(random.randbytes(32))
        parent = bip32_derive(master, "m/0'")
        keys = [bip32_ckd(parent, i)["k"] for i in range(13)]
        for mapping in MAPPINGS.values():
            for mask in (mask_low, mask_high):
                _, matches = compare_keys(keys, mask, mapping)
                for n in matches:
                    counts[n] += 1
    return {
        "trials": trials * len(MAPPINGS) * 2,
        "single_puzzle_match_counts": counts,
        "expected_counts": {
            n: round(trials * len(MAPPINGS) * 2 / (2 ** (n - 1)), 1) for n in range(2, 13)
        },
    }


def main():
    t0 = time.time()
    bip32_validation = validate_bip32()
    electrum_validation = validate_electrum()
    if not bip32_validation["ok"]:
        raise SystemExit("BIP32 test-vector validation failed; refusing to run attack")
    if not electrum_validation["ok"]:
        raise SystemExit("Electrum test-vector validation failed; refusing to run attack")

    print("validations passed; running BIP32 cascade...", flush=True)
    bip32 = run_bip32()
    print("bip32 done", bip32["seeds_tried"], "seeds", bip32["runtime_s"], "s", flush=True)
    print("running Electrum 1.x cascade...", flush=True)
    electrum = run_electrum()
    print("electrum done", electrum["seeds_tried"], "seeds", electrum["runtime_s"], "s", flush=True)
    control = calibration()

    out = {
        "model": "H-H deterministic-wallet cascade from weak seeds, both masking sides",
        "known_puzzles": list(range(1, 13)),
        "low_bit_model": "k_n = 2^(n-1) | (s_n mod 2^(n-1))",
        "high_bit_model": "k_n = 2^(n-1) | top(n-1) bits of s_n",
        "ec_backend": EC_BACKEND,
        "test_vectors": {"bip32": bip32_validation, "electrum_v1": electrum_validation},
        "seed_spaces": {
            "bip32": "10,000 integer strings; 1,096 dates x 4 formats; 1,489 hourly unix timestamps (2014-12-01..2015-02-01); 65 phrases; 2,000 MT19937 randbytes(32) variants; each text source also tested as SHA256 and SHA256d preimage, raw only when 16-64 bytes; receiving and change paths",
            "electrum_v1": "40 integer strings; 60 phrases; 24 months x 2 date formats; 12 MT19937 randbytes(16); each source mapped to a 128-bit seed via MD5 or SHA256[:16]; receiving and change chains",
        },
        "results": {"bip32": bip32, "electrum_v1": electrum},
        "calibration_random_seeds": control,
        "interpretation": (
            "A strict hit requires all of puzzles #2..#12 to match from one seed/path/mapping/mask. "
            "No strict hit means these bounded weak-seed wallet spaces are excluded; it is not proof "
            "that the puzzle keys are secure or that no other seed exists. Single-puzzle matches at "
            "the rate 1/2^(n-1) are expected chance matches (see calibration), not evidence."
        ),
        "runtime_seconds": round(time.time() - t0, 1),
    }
    Path("research/alpha/wallet_cascades.json").write_text(json.dumps(out, indent=2))
    print(json.dumps(out, indent=2))


if __name__ == "__main__":
    main()
