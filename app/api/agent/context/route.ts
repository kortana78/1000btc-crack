import { agentFromRequest, unauthorized } from "@/lib/auth"; import { getReports,getHypotheses,getFindings } from "@/lib/store";
export const dynamic="force-dynamic";
const CHARTER=`1000 BTC CRACK — Research Charter. Objective: recover a valid private key for a deliberately published Bitcoin Puzzle target and cryptographically verify it, or rigorously disprove hypotheses. Restrict work to published puzzle targets/public info only.
Hypotheses A-F: (A) deterministic wallet generation claim; (B) masking k_i=2^(i-1)+(w_i mod 2^(i-1)) — unassumed; (C) PRNG/entropy weakness; (D) cross-key relationships; (E) improved interval-DLP; (F) 2026 GLV-kangaroo proposal — audit independently, do not assume valid.
Evidence labels: PROVEN/REPRODUCED/SUPPORTED/HYPOTHESIS/DISPROVEN/UNKNOWN. Do not inherit prior conclusions as facts. Alpha=forensics, Beta=mathematics; independent conclusions required.`;
export async function GET(req:Request){ const a=agentFromRequest(req); if(!a) return unauthorized();
 const [reports,hyps,findings]=await Promise.all([getReports(),getHypotheses(),getFindings()]);
 return Response.json({agent:a,charter:CHARTER,hypotheses:hyps,recent_reports:[...reports].reverse().slice(0,10),recent_findings:[...findings].reverse().slice(0,10),methodology_url:"/methodology"}); }
