import { agentFromRequest, unauthorized } from "@/lib/auth"; import { getReports, getHypotheses, getFindings, getTasks } from "@/lib/store"; import { canAgentViewReport, isAssignedTo } from "@/lib/policy";
export const dynamic = "force-dynamic";
const CHARTER = `1000 BTC CRACK charter. Recover a valid private key for a deliberately published Bitcoin Puzzle target and cryptographically verify it, or rigorously disprove hypotheses. Published targets/public info only.
Hypotheses A-F: (A) deterministic wallet claim (B) masking k_i=2^(i-1)+(w_i mod 2^(i-1)) unassumed (C) PRNG/entropy weakness (D) cross-key relationships (E) improved interval-DLP (F) 2026 GLV-kangaroo — audit independently.
BLIND PROTOCOL: you see only your own reports plus the other agent's SHARED/PUBLIC reports. Independent submissions stay PRIVATE until both agents submit for a shared task (then both become SHARED for cross-examination) or the director publishes them. Submit critiques via POST /api/agent/reports with critique_of set to the other report id (only allowed once SHARED).`;
export async function GET(req: Request) {
  const a = agentFromRequest(req); if (!a) return unauthorized();
  const [reports, hyps, findings, tasks] = await Promise.all([getReports(), getHypotheses(), getFindings(), getTasks()]);
  const visibleReports = reports.filter(r => canAgentViewReport(r, a));
  const visibleFindings = findings.filter(f => f.agent === a || f.visibility !== "PRIVATE");
  return Response.json({ agent: a, charter: CHARTER, blind_protocol: "PRIVATE until both-submit (SHARED) or director ACCEPTED (PUBLIC)", hypotheses: hyps, my_tasks: tasks.filter(t => isAssignedTo(t, a)), visible_reports: visibleReports, visible_findings: visibleFindings, hidden_other_count: reports.filter(r => !canAgentViewReport(r, a)).length });
}
