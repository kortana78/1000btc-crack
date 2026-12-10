import { isAdmin } from "@/lib/auth"; import { getRow } from "@/lib/store";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  if (!isAdmin(req)) return Response.json({ error: "Unauthorized admin." }, { status: 401 });
  const taskId = new URL(req.url).searchParams.get("task_id") || "";
  const t = getRow("tasks", taskId); if (!t) return Response.json({ error: "Task not found" }, { status: 404 });
  const prompt = [
    `You are Agent ${t.assigned_agent} for 1000 BTC CRACK (Bitcoin Puzzle Cryptanalysis Lab).`,
    `TASK ${t.id} — ${t.title} [priority ${t.priority}${t.deadline ? ", deadline " + t.deadline : ""}]`,
    ``, `BRIEF:`, t.description, ``,
    `RESEARCH QUESTIONS:`, ...(t.questions || []).map((q: string) => `- ${q}`), ``,
    `DELIVERABLES:`, ...(t.deliverables || []).map((d: string) => `- ${d}`), ``,
    `RULES: Blind protocol — do not assume the other agent's conclusions. Evidence labels PROVEN/REPRODUCED/SUPPORTED/HYPOTHESIS/DISPROVEN/UNKNOWN. Cite source URLs. Record failures. Restricted to published puzzle targets/public info only.`,
    `Submit via the internal runner (no token needed, local): node scripts/agent-runner.mjs claim ${t.assigned_agent === "BOTH" ? "ALPHA" : t.assigned_agent} ${t.id}  then  submit-report <AGENT> <report.json>  (fields: title, task_id, summary, body_md, citations, confidence, evidence_label, limitations, counterexamples, next_steps).`,
    `Full generated prompt for external models: paste this text; HTTP API alternative: GET /api/agent/context with agent Bearer token (server-side only).`,
  ].join("\n");
  return Response.json({ task_id: t.id, prompt });
}
