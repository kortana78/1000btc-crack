import type { Target, Task, Report, Experiment, Finding, Source, Hypothesis } from "./types";

const pow2 = (n:number) => (1n << BigInt(n)).toString();

const prov = (notes = ""): Target["provenance"] => ({
  address: { value: null, source: null, status: "UNVERIFIED", date: null, notes },
  public_key: { value: null, source: null, status: "UNVERIFIED", date: null, notes: "Exposure + tx ref must be verified on-chain (TASK-003)." },
  reward_btc: { value: null, source: null, status: "UNVERIFIED", date: null, notes },
  balance_btc: { value: null, source: null, status: "UNVERIFIED", date: null, notes },
  status: { value: null, source: null, status: "UNVERIFIED", date: null, notes },
  interval: { value: null, source: "conventional 2^(n-1)..2^n-1 hypothesis form", status: "UNVERIFIED", date: null, notes: "Construction hypothesis (A/B), not established fact." },
});
export const seedTargets: Target[] = Array.from({ length: 160 }, (_, i) => {
  const n = i + 1;
  return {
    id: n, puzzle: n, reward_btc: null, address: "", public_key: null,
    interval_lo: pow2(n - 1), interval_hi: ((1n << BigInt(n)) - 1n).toString(), bits: n,
    pubkey_exposed: null, exposure: "UNKNOWN" as const, pubkey_tx_ref: null,
    balance_btc: null, status: "UNKNOWN" as const, verified: false, verification_date: null,
    source_refs: [],
    notes: n === 140
      ? "INITIAL WORKING TARGET — UNVERIFIED. All fields pending independent verification (TASK-003). Interval is the conventional hypothesis form."
      : "Placeholder for all-160 index coverage. NO fields invented — every field UNVERIFIED until TASK-003 sources it.",
    provenance: prov(),
  };
});

export const seedHypotheses: Hypothesis[] = [
  {id:"H-A",title:"Deterministic wallet generation",workstream:"Deterministic wallet reconstruction",status:"UNDER INVESTIGATION",evidence_label:"HYPOTHESIS",statement:"Creator claimed puzzle keys were consecutive entries from a deterministic wallet with masking. Treated as a claim to investigate, not proof."},
  {id:"H-B",title:"Masking construction k_i = 2^(i-1) + (w_i mod 2^(i-1))",workstream:"Masking and truncation investigation",status:"UNTESTED",evidence_label:"HYPOTHESIS",statement:"Possible masking transformation. Must be tested against known recovered scalars; alternatives included."},
  {id:"H-C",title:"PRNG / entropy weakness",workstream:"PRNG and entropy analysis",status:"UNTESTED",evidence_label:"HYPOTHESIS",statement:"Original generator may have relied on insecure PRNG, predictable seed, weak entropy or implementation defect — or none of these."},
  {id:"H-D",title:"Cross-key relationships in recovered dataset",workstream:"Recovered-key dataset analysis",status:"UNTESTED",evidence_label:"HYPOTHESIS",statement:"Known historical solutions may (or may not) reveal relationships exploitable on remaining targets."},
  {id:"H-E",title:"Improved interval-DLP algorithms",workstream:"Bounded discrete logarithms",status:"UNDER INVESTIGATION",evidence_label:"HYPOTHESIS",statement:"Improvements to bounded discrete-log methods may reduce real expected cost. Requires benchmarking, not assertion."},
  {id:"H-F",title:"GLV-kangaroo equivalence-class proposal (2026)",workstream:"GLV endomorphism",status:"UNTESTED",evidence_label:"UNKNOWN",statement:"Independent audit required. Do not assume claimed interval reduction is valid. Recalculate GLV interval-overlap argument and all constants independently (TASK-004)."},
];

export const seedTasks: Task[] = [
  {id:"TASK-001",title:"Historical Construction Reconstruction",description:"Investigate the original deterministic-wallet statement, possible generation algorithms, masking interpretations and known recovered key data.",assigned_agent:"ALPHA",priority:"CRITICAL",questions:["What exactly did the creator claim, in primary sources?","Which wallet derivation algorithms were available at the time?","Which masking interpretations are distinguishable on recovered keys?"],deliverables:["Structured report","Ranked construction hypotheses","Distinguishing experiments"],dependencies:[],status:"ASSIGNED",deadline:null,related_reports:[],claimed_by:null,claimed_at:null,blocked_reason:null,created_at:"2026-12-10"},
  {id:"TASK-002",title:"Existing Solver Reverse Engineering (RCKangaroo)",description:"Study the RCKangaroo repository from source code: architecture, scalar bookkeeping, symmetry handling, distinguished points, collision recovery, assumptions. Not a README summary.",assigned_agent:"BETA",priority:"HIGH",questions:["How are scalars represented and updated?","How are negation/GLV symmetries handled in code?","What is the distinguished-point strategy and collision recovery path?"],deliverables:["Source-audited report with file/function citations","Architecture diagram (text)","Assumption list"],dependencies:[],status:"ASSIGNED",deadline:null,related_reports:[],claimed_by:null,claimed_at:null,blocked_reason:null,created_at:"2026-12-10"},
  {id:"TASK-003",title:"Independent Dataset Audit",description:"Construct a verified dataset of historical puzzle indices, known solutions, published addresses, public keys, intervals and transaction references. Document missing/uncertain records.",assigned_agent:"ALPHA",priority:"HIGH",questions:["Which records are primary-source verified?","What is missing or contradictory?"],deliverables:["Dataset (CSV/JSON in repo) with per-field provenance","Uncertainty register"],dependencies:["TASK-001"],status:"BACKLOG",deadline:null,related_reports:[],claimed_by:null,claimed_at:null,blocked_reason:null,created_at:"2026-12-10"},
  {id:"TASK-004",title:"Bounded-DLP Mathematical Audit",description:"Derive interval-DLP formulation for an exposed public key. Independently examine the GLV proposal; determine exactly which complexity claims are justified.",assigned_agent:"BETA",priority:"CRITICAL",questions:["Is the GLV interval-overlap / interval-reduction argument valid?","What are corrected constants and expected complexities?","Under what conditions (if any) does it beat standard kangaroo?"],deliverables:["Derivation-first report with equations","Independent numerical recalculation","Counterexamples / edge cases"],dependencies:["TASK-002"],status:"ASSIGNED",deadline:null,related_reports:[],claimed_by:null,claimed_at:null,blocked_reason:null,created_at:"2026-12-10"},
  {id:"TASK-005",title:"Attack Prioritization (independent, both agents)",description:"Each agent independently ranks most promising avenues to recover an actual remaining puzzle key. Expected benefit, assumptions, evidence, computational requirements, falsification tests.",assigned_agent:"BOTH",priority:"HIGH",questions:["Which avenues survive falsification tests?","What is the honest expected cost vs. standard kangaroo?"],deliverables:["ALPHA ranking report","BETA ranking report","Points of disagreement explicitly flagged"],dependencies:["TASK-001","TASK-004"],status:"BACKLOG",deadline:null,related_reports:[],claimed_by:null,claimed_at:null,blocked_reason:null,created_at:"2026-12-10"},
];

export const seedReports: Report[] = [
  {id:"RPT-SAMPLE-ALPHA-001",agent:"ALPHA",title:"[SAMPLE FORMAT] Charter restatement & evidence standards",task_id:"TASK-001",date:"2026-12-10",summary:"Sample report demonstrating the required format. Not a research finding.",body_md:`## Purpose\nThis seeded report shows the expected structure only. It makes no cryptanalytic claim.\n\n## Method\nReports must separate proof / computational evidence / speculation and carry an evidence label.\n\n$$Q = kG, \\quad k \\in [2^{139},\\, 2^{140}-1] \\text{ (Hypothesis form for puzzle 140 — to be verified)}$$`,citations:["https://www.secg.org/sec2-v2.pdf"],confidence:1,reproducibility:"N/A — format sample",limitations:"Sample only.",counterexamples:"N/A",next_steps:"Replace with genuine TASK-001 submission via POST /api/agent/reports.",evidence_label:"HYPOTHESIS",version:1,status:"SAMPLE",visibility:"PUBLIC",supersedes_id:null,critique_of:null},
  {id:"RPT-SAMPLE-BETA-001",agent:"BETA",title:"[SAMPLE FORMAT] Bounded-DLP framing",task_id:"TASK-004",date:"2026-12-10",summary:"Sample report demonstrating format. Derivation skeleton only; GLV audit not yet performed.",body_md:`## Framing\nGiven exposed $Q=kG$ with $k\\in[a,b]$, Pollard kangaroo complexity is $O(\\sqrt{b-a})$ group operations (standard result; constants depend on walk design).\n\nAny claimed improvement must be benchmarked and its interval-reduction argument independently recalculated (TASK-004).`,citations:["https://www.secg.org/sec2-v2.pdf"],confidence:1,reproducibility:"N/A — format sample",limitations:"Sample only; no GLV claim endorsed.",counterexamples:"Not yet tested.",next_steps:"Complete TASK-002 source audit, then TASK-004 derivation.",evidence_label:"UNKNOWN",version:1,status:"SAMPLE",visibility:"PUBLIC",supersedes_id:null,critique_of:null},
];

export const seedExperiments: Experiment[] = [];
export const seedFindings: Finding[] = [
  {id:"FND-SEED-001",agent:"ALPHA",title:"Evidence discipline adopted",claim:"No prior-discussion conclusion is inherited as fact. GLV constants, wallet claims and masking form are all treated as hypotheses until independently reproduced.",evidence_label:"HYPOTHESIS",details_md:"See Methodology page and Research Charter (Hypotheses A–F).",citations:[],visibility:"PUBLIC",task_id:null,created_at:"2026-12-10"},
];

export const seedSources: Source[] = [
  {id:1,title:"SEC 2: Recommended Elliptic Curve Domain Parameters (secp256k1)",author:"Certicom Research",published:"2010-09-21",url:"https://www.secg.org/sec2-v2.pdf",category:"Primary — standard",accessed:"2026-12-10",excerpt:"Defines secp256k1 curve, order n, generator G, and endomorphism-relevant parameters.",claims_supported:"secp256k1 group order and generator used in all derivations.",reliability:"PRIMARY",assessment:"Authoritative standards document."},
  {id:2,title:"RCKangaroo repository",author:"RetiredCoder",published:null,url:"https://github.com/RetiredC/RCKangaroo",category:"Implementation — to be audited in TASK-002",accessed:"2026-12-10",excerpt:"Pollard kangaroo solver with GPU acceleration. Audit must inspect source, not README.",claims_supported:"Existing solver architecture (pending TASK-002 audit).",reliability:"PRIMARY",assessment:"Primary implementation source; claims not yet independently verified."},
  {id:3,title:"Bitcoin Puzzle documentation / address lists",author:"Community records",published:null,url:"https://btcpuzzle.info",category:"Secondary index — verify against chain",accessed:"2026-12-10",excerpt:"Aggregates puzzle addresses. Every field must be re-verified on-chain before use (TASK-003).",claims_supported:"Candidate target list only — NOT verified facts.",reliability:"SECONDARY",assessment:"Useful index; treat as unverified until cross-checked with transactions."},
];

export const workstreams = ["Original puzzle construction","Deterministic wallet reconstruction","PRNG and entropy analysis","Masking and truncation investigation","Historical wallet implementation analysis","Recovered-key dataset analysis","secp256k1 mathematics","Bounded discrete logarithms","Pollard kangaroo","GLV endomorphism","GPU and distributed computation","New mathematical approaches"];
