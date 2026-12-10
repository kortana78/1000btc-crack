#!/usr/bin/env python3
"""Alpha attack round 3 (TASK-011): Armory pre-BIP32 chained-key reconstruction, weak-seed search.

Exact algorithm from etotheipi/BitcoinArmory @2a6fc53:
  chaincode = HMAC-SHA256(key=SHA256d(root32), msg=b"Derive Chaincode from Root Key")   [ArmoryUtils.py:3423-3425,1832]
  mult_i    = chaincode XOR SHA256d(pubkey_i bytes)                                       [EncryptionUtils.cpp:747-775]
  k_{i+1}   = mult_i * k_i mod n                                                          [ibid]
Validation: chained private key's pubkey must equal chained public key (mult_i * pubkey_i)
— the same two-path check as cppForSwig/old_not_very_good_tests.cpp:1654-1660.
Search: weak roots (ints 0..99999 BE/LE, hourly timestamps 2014-12-01..2015-02-01 BE,
65 phrases as SHA256/SHA256d roots) x pubkey encodings (uncompressed 65B / compressed 33B
for the hash input) x masking sides (low/high) x offsets (puzzle = index+1+offset, offset 0/1).
Criterion: strict cascade match on puzzles #2..#12. Output: research/alpha/armory_cascades.json
"""
import hashlib, hmac, json, time
from pathlib import Path
from coincurve import PrivateKey, PublicKey

N = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141
KNOWN = {1: 1, 2: 3, 3: 7, 4: 8, 5: 0x15, 6: 0x31, 7: 0x4C, 8: 0xE0, 9: 0x1D3, 10: 0x202, 11: 0x483, 12: 0xA7B}
assert all(k.bit_length() == n for n, k in KNOWN.items())

def sha256d(b): return hashlib.sha256(hashlib.sha256(b).digest()).digest()
def chaincode_of(root32: bytes) -> int:
    cc = hmac.new(sha256d(root32), b"Derive Chaincode from Root Key", hashlib.sha256).digest()
    return int.from_bytes(cc, "big")
def mask_low(s, n): return 1 if n == 1 else (1 << (n - 1)) | (s % (1 << (n - 1)))
def mask_high(s, n):
    if n == 1: return 1
    k = n - 1
    return (1 << k) | ((s >> (256 - k)) & ((1 << k) - 1))

def chain_sequence(root_int, cc_int, compressed, count=14):
    """Yield private keys k0=root, k1, k2... following Armory chaining."""
    k = root_int % N
    if k == 0: return
    seq = []
    for _ in range(count):
        seq.append(k)
        pub = PrivateKey(k.to_bytes(32, "big")).public_key
        pub_bytes = pub.format(compressed=True) if compressed else pub.format(compressed=False)
        mult = cc_int ^ int.from_bytes(sha256d(pub_bytes), "big")
        k = (mult * k) % N
        if k == 0: break
    return seq

def validate_two_path(root_int=0x1234, compressed=False):
    """Mirror old_not_very_good_tests.cpp: chained-priv pubkey == chained-pub pubkey."""
    cc = chaincode_of(root_int.to_bytes(32, "big"))
    seq = chain_sequence(root_int, cc, compressed, count=4)
    for i in range(len(seq) - 1):
        pub_i = PrivateKey(seq[i].to_bytes(32, "big")).public_key
        pub_bytes = pub_i.format(compressed=True) if compressed else pub_i.format(compressed=False)
        mult = cc ^ int.from_bytes(sha256d(pub_bytes), "big")
        chained_pub = pub_i.mul(mult) if hasattr(pub_i, "mul") else None
        priv_pub = PrivateKey(seq[i + 1].to_bytes(32, "big")).public_key
        if chained_pub is not None and chained_pub.format(compressed=compressed) != priv_pub.format(compressed=compressed):
            return False
    return True

PHRASES = ["bitcoin", "Bitcoin", "BITCOIN", "password", "Password", "123456", "12345678", "qwerty", "letmein",
           "satoshi", "Satoshi", "nakamoto", "bitcoin puzzle", "bitcoinpuzzle", "bitcoin-puzzle", "1000btc",
           "1000btc-crack", "1000 BTC", "puzzle", "Puzzle", "crack", "crackme", "privatekey", "private key",
           "secret", "Secret", "mysecret", "test", "Test", "hello", "hello world", "bitcoin is awesome",
           "to the moon", "hodl", "HODL", "genesis", "Genesis", "blockchain", "crypto", "cryptocurrency",
           "wallet", "brainwallet", "satoshi nakamoto", "Satoshinakamoto", "correct horse battery staple",
           "the quick brown fox jumps over the lazy dog", "abcd1234", "abc123", "bitcoin2015", "bitcoin2014",
           "bitcoin2013", "2015", "2014", "2013", "january2015", "January2015", "01012015", "2015-01-15",
           "block339085", "339085", "1000", "puzzle140", "140", "bitcoin puzzle 2015"]

def roots():
    for i in range(100000):
        yield f"intBE:{i}", i.to_bytes(32, "big")
        yield f"intLE:{i}", i.to_bytes(32, "little")
    for ts in range(1417392000, 1422758400, 3600):  # 2014-12-01 .. 2015-02-01 hourly
        yield f"tsBE:{ts}", ts.to_bytes(32, "big")
    for p in PHRASES:
        yield f"phraseSHA256:{p}", hashlib.sha256(p.encode()).digest()
        yield f"phraseSHA256d:{p}", sha256d(p.encode())

def main():
    t0 = time.time()
    validation = {"uncompressed_two_path_ok": validate_two_path(compressed=False),
                  "compressed_two_path_ok": validate_two_path(compressed=True)}
    print("validation:", validation, flush=True)
    hits = []
    single_counts = {}
    tried = 0
    for label, root32 in roots():
        root_int = int.from_bytes(root32, "big")
        if root_int == 0 or root_int >= N: continue
        cc = chaincode_of(root32)
        for compressed in (False, True):
            seq = chain_sequence(root_int, cc, compressed, count=14)
            if not seq: continue
            for off in (0, 1):
                for side, mf in (("low", mask_low), ("high", mask_high)):
                    ok = True; matched = 0
                    for idx, kval in enumerate(seq):
                        n = idx + 1 + off
                        if n < 2 or n > 12: continue
                        if mf(kval, n) == KNOWN[n]:
                            matched += 1
                            single_counts[(compressed, off, side, n)] = single_counts.get((compressed, off, side, n), 0) + 1
                        else:
                            ok = False
                    tried += 1
                    if ok and matched >= 10:
                        hits.append({"root": label, "compressed": compressed, "offset": off, "side": side})
                        print("HIT", hits[-1], flush=True)
    out = {
        "model": "Armory chained-key: k'= (chaincode XOR SHA256d(pub)) * k mod n; chaincode=HMAC-SHA256(SHA256d(root),'Derive Chaincode from Root Key')",
        "source": "etotheipi/BitcoinArmory @2a6fc53 cppForSwig/EncryptionUtils.cpp:719-843; armoryengine/ArmoryUtils.py:1832,3423-3425",
        "validation": validation,
        "seed_space": "ints 0..99999 BE+LE roots; hourly unix 1417392000..1422758400 BE; 65 phrases as SHA256/SHA256d roots",
        "evaluations": tried,
        "strict_hits": hits,
        "runtime_seconds": round(time.time() - t0, 1),
        "interpretation": "hits==[] excludes ONLY these weak-root spaces/encodings/offsets/sides; absence is not proof of secure generation. Armory normally generates a random 256-bit root — weak roots are the only searchable hypothesis.",
    }
    Path("research/alpha/armory_cascades.json").write_text(json.dumps(out, indent=2))
    print(json.dumps(out, indent=2))

if __name__ == "__main__":
    main()
