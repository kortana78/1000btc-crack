#!/usr/bin/env python3
"""Beta TASK-005 cost model: honest expected-cost table for remaining-target avenues.

All throughput figures are LABELLED ASSUMPTIONS (secondary claim: ~8e9 ops/s per
RTX-4090-class GPU for RCKangaroo-style kernels, from TASK-002 code comments).
Constants: classic K=2.0 (theory), improved-jump K=1.71 (heuristic), negation
K=1.15 (RCKangaroo empirical model), GS-GLV-2D K=0.985 (theory, O(sqrt(N)) memory).
Output: research/beta/task005_costs.json
"""
import json
from pathlib import Path

SEC_YEAR = 365.25 * 86400
PER_GPU = 8e9  # ASSUMPTION (secondary claim), not measured here

def years(ops, gpus): return ops / (PER_GPU * gpus) / SEC_YEAR

out = {"assumptions": {"per_gpu_ops_per_sec": PER_GPU, "note": "secondary claim, not benchmarked in this lab"},
       "targets": {}}
for puzzle in (71, 135, 140):
    width_bits = puzzle - 1  # interval [2^(n-1), 2^n)
    row = {}
    for name, K in [("classic_K2.0", 2.0), ("improved_jump_K1.71", 1.71), ("negation_K1.15", 1.15), ("GS_GLV_theory_K0.985", 0.985)]:
        ops = K * 2 ** (width_bits / 2)
        row[name] = {"ops": ops, "years_1gpu": years(ops, 1), "years_100gpu": years(ops, 100), "years_1000gpu": years(ops, 1000)}
    out["targets"][str(puzzle)] = row

out["bruteforce_hash_only"] = {
    "puzzle71_expected_trials": 2.0 ** 69,  # half of 2^70 width, uniform position
    "years_10gpu_at_1.5e9_keys_s_per_gpu": (2.0 ** 69) / (1.5e9 * 10) / SEC_YEAR,
}
# Gaudry-Schost memory: sets of ~sqrt(N) entries (optimistic), 32 bytes/entry minimum
out["gaudry_schost_memory"] = {}
for puzzle in (60, 80, 100, 140):
    entries = 2 ** ((puzzle - 1) / 2)
    out["gaudry_schost_memory"][str(puzzle)] = {"entries_per_set": entries, "bytes_32B_per_entry": entries * 32}
# Kangaroo DP storage at #140, K=1.15: (32+4+4) bytes per DP-row model from RCKangaroo SolvePoint
ops140 = 1.15 * 2 ** (139 / 2)
out["kangaroo_dp_storage_puzzle140"] = {f"DP{dp}": {"dp_count": ops140 / 2 ** dp, "bytes_40B_per_dp": 40 * ops140 / 2 ** dp} for dp in (24, 28, 32)}
out["verdicts"] = {
    "gs_2d_at_140": "INFEASIBLE memory: ~2^69.5 entries/set",
    "kangaroo_140_single_gpu_years_K1.15": years(ops140, 1),
    "kangaroo_140_100gpu_years_K1.15": years(ops140, 100),
}
Path("research/beta").mkdir(parents=True, exist_ok=True)
Path("research/beta/task005_costs.json").write_text(json.dumps(out, indent=2))
print(json.dumps(out["verdicts"], indent=2))
print("GS memory #80 bytes:", out["gaudry_schost_memory"]["80"]["bytes_32B_per_entry"])
print("DP storage #140 DP32 bytes:", out["kangaroo_dp_storage_puzzle140"]["DP32"]["bytes_40B_per_dp"])
