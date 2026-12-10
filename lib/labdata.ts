export const SECP256K1 = {
  p: "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEFFFFFC2F",
  n: "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141",
  Gx: "79BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798",
  Gy: "483ADA7726A3C4655DA4FBFC0E1108A8FD17B448A68554199C47D08FFB10D4B8",
  equation: "y^2 = x^3 + 7  (mod p)",
};
export interface ConstructionHypothesis { id: string; name: string; formula: string; status: string; test: string; evidence: string; }
export const constructionHypotheses: ConstructionHypothesis[] = [
  { id: "CF-1", name: "Low-bit masking (proposed, UNASSUMED)", formula: "k_i = 2^(i-1) + (w_i mod 2^(i-1))", status: "HYPOTHESIS", test: "Must reproduce MULTIPLE recovered keys exactly from a single wallet stream w_i; single-key fit is not evidence. TASK-001/003.", evidence: "Creator statement is a claim, not proof." },
  { id: "CF-2", name: "Direct sequential wallet entries + truncation variants", formula: "k_i = trunc_{i bits}(w_i) with alternative endian/orderings", status: "UNTESTED", test: "Enumerate historical wallet derivations (BIP32-style, raw SHA256 chains, Brainwallet-era schemes); test each against recovered dataset.", evidence: "Open — historical software audit needed (Alpha)." },
  { id: "CF-3", name: "Weak/predictable PRNG stream", formula: "w_i = PRNG(seed)_i, seed low-entropy or time-derived", status: "UNTESTED", test: "Recovered-key dataset must be consistent with ONE seed/PRNG across many puzzles; brute-force seed space must be bounded and stated.", evidence: "Open — statistical + source audit (Alpha)." },
  { id: "CF-4", name: "Cross-puzzle linear/structural relations", formula: "k_j = f(k_i) for simple f (increment, XOR, affine)", status: "UNTESTED", test: "Check all recovered pairs for affine/XOR relations; report negative results too.", evidence: "Open — dataset audit (TASK-003)." },
];
export const mathTopics = [
  { name: "Pollard kangaroo (bounded DLP)", kind: "THEORY + EMPIRICAL", detail: "Expected O(sqrt(N)) group ops for interval width N (with jump-size tuning). Constants and distinguished-point density are implementation choices — benchmark, don't assert." },
  { name: "Negation symmetry", kind: "THEORY", detail: "Walking on {P,-P} equivalence classes can reduce effective work. Correctness requires careful scalar bookkeeping (collision recovery must track sign/coset)." },
  { name: "GLV endomorphism", kind: "AUDITED (TASK-004): interval speedup REFUTED", detail: "secp256k1 has an efficiently computable endomorphism (beta/lambda constants verified). The 2026 y-invariant GLV-kangaroo proposal (claimed K~0.66-0.72) is REFUTED as an interval speedup: equivalence classes of interval points almost never meet other interval points (toy model: 338 canonical vs 337 raw collisions), and per-step canonicalization multiplies distances by lambda mod n, destroying interval directionality — Galbraith-Ruprai's objection stands. Justified GLV uses: scalar multiplication and full-group rho; Gaudry-Schost 2D remains theoretical K~0.985. Negation-only kangaroo K~1.15 (empirical) stands." },
  { name: "GPU / distributed DP search", kind: "EMPIRICAL", detail: "Throughput is hardware + implementation dependent. Report ops/sec, distinguished-point rate, and hardware for every benchmark (Experiment records require this)." },
  { name: "Alternative formulations (BSGS, lattice-adjacent)", kind: "THEORY", detail: "BSGS is memory-heavy; lattice reductions for ECDLP are not established for this curve/scale. Any new formulation must state assumptions and falsification tests (TASK-005)." },
];
