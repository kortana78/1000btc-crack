import Markdown from "@/components/Markdown";
const md=`## Scientific standards (binding)

### 1. Claims need derivations or reproducible references
Every major mathematical claim carries its derivation or a reproducible reference. Every code-based claim carries a test/reproduction procedure. Every claimed vulnerability identifies the precise defect and shows it affects an actual puzzle construction assumption.

### 2. Nothing inherited as fact
Prior-discussion conclusions are **not** inherited: GLV interval-overlap argument, GLV constants, creator wallet description, masking form — all independently recalculated/tested before use.

### 3. Evidence labels
- **PROVEN** — mathematically established
- **REPRODUCED** — independently repeated computationally
- **SUPPORTED** — strong evidence, incomplete verification
- **HYPOTHESIS** — plausible, not established
- **DISPROVEN** — contradicted by evidence
- **UNKNOWN** — insufficient information

Hypothesis statuses: UNTESTED · UNDER INVESTIGATION · SUPPORTED · VERIFIED · DISPROVEN.

### 4. Verification rules
- No generator identified without reproducing multiple known keys.
- No faster-algorithm claim without benchmarking.
- No private-key recovery claim without checking public key + target address.
- Failed experiments recorded. Uncertainty stated explicitly. Source URLs cited next to claims.
- Mathematical proof, computational evidence and speculation are labelled distinctly.

### 5. Two-agent independence
Alpha (generator forensics) and Beta (mathematical cryptanalysis) maintain independent conclusions. Neither assumes the other's finding correct without verification. Disagreements are flagged, not smoothed over (TASK-005).

### 6. Scope
Work restricted to deliberately published puzzle targets and associated public information. No unrelated wallets, no credentials, no compromising third-party infrastructure.

## secp256k1 reference

$$Q = kG \\pmod n, \\qquad k \\in [a,b] \\ \\Rightarrow\\ \\text{bounded DLP}$$

Standard Pollard kangaroo expected complexity: $O(\\sqrt{b-a})$ group operations. Any improvement claim must state its assumptions, constants, and benchmark evidence.`;
export default function Page(){ return <div className="max-w-3xl"><h1 className="text-2xl font-bold mb-3">Methodology</h1><div className="panel"><Markdown text={md}/></div></div>; }
