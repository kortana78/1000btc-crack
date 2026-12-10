#!/usr/bin/env python3
"""Alpha attack round 1a: on-chain provenance pass via Blockstream API.
For puzzles #140, #135, #71: balance/status from chain stats; extract any
pubkey revealed in spending scriptSigs and compare with dataset pubkeys.
Output: research/alpha/onchain_summary.json (no secrets; these are public chain data).
"""
import json, urllib.request
from pathlib import Path

API = "https://blockstream.info/api"
TARGETS = {
    140: ("1QKBaU6WAeycb3DbKbLBkX7vJiaS8r42Xo", "031f6a332d3c5c4f2de2378c012f429cd109ba07d69690c6c701b6bb87860d6640"),
    135: ("16RGFo6hjq9ym6Pj7N5H7L1NR1rVPJyw2v", "02145d2611c823a396ef6712ce0f712f09b9b4f3135e3e0aa3230fb9b6d08d1e16"),
    71: ("1PWo3JeB9jrGwfHDNpdGK54CRas7fsVzXU", None),
}

def get(path):
    req = urllib.request.Request(API + path, headers={"User-Agent": "1000btc-crack-alpha-audit"})
    return json.loads(urllib.request.urlopen(req, timeout=60).read())

def compress_if_uncompressed(hexpk):
    b = bytes.fromhex(hexpk)
    if len(b) == 33: return hexpk.lower()
    if len(b) == 65 and b[0] == 4:
        y = int.from_bytes(b[33:65], "big")
        return ("03" if y & 1 else "02") + b[1:33].hex()
    return hexpk.lower()

out = {}
for n, (addr, dataset_pub) in TARGETS.items():
    info = get(f"/address/{addr}")
    cs, ms = info["chain_stats"], info.get("mempool_stats", {})
    funded = cs["funded_txo_sum"] + ms.get("funded_txo_sum", 0)
    spent = cs["spent_txo_sum"] + ms.get("spent_txo_sum", 0)
    balance_sat = funded - spent
    txs = get(f"/address/{addr}/txs")
    spends = []
    for tx in txs:
        for vin in tx.get("vin", []):
            prev = vin.get("prevout") or {}
            if prev.get("scriptpubkey_address") == addr:
                pks = []
                for tok in (vin.get("scriptsig_asm") or "").split():
                    if len(tok) in (66, 130) and all(c in "0123456789abcdefABCDEF" for c in tok):
                        pks.append(compress_if_uncompressed(tok))
                spends.append({"txid": tx["txid"], "block_height": tx.get("status", {}).get("block_height"),
                               "pubkeys_in_scriptsig": pks})
    rec = {
        "puzzle": n, "address": addr, "dataset_pubkey": dataset_pub,
        "funded_sat": funded, "spent_sat": spent, "balance_sat_chain_plus_mempool": balance_sat,
        "balance_btc": balance_sat / 1e8, "tx_count": cs["tx_count"] + ms.get("tx_count", 0),
        "status_inferred": "FUNDED_NOT_DRAINED" if balance_sat > 0 else ("SPENT/DRAINED" if spent > 0 else "EMPTY"),
        "spending_txs_from_this_address": spends,
    }
    if dataset_pub:
        rec["exposure_pubkey_matches_dataset"] = any(dataset_pub in s["pubkeys_in_scriptsig"] for s in spends)
    out[str(n)] = rec
    print(n, rec["status_inferred"], rec["balance_btc"], "BTC | spends:", [(s["txid"][:12], s["pubkeys_in_scriptsig"]) for s in spends])

Path("research/alpha").mkdir(parents=True, exist_ok=True)
Path("research/alpha/onchain_summary.json").write_text(json.dumps(out, indent=2))
print("written research/alpha/onchain_summary.json")
