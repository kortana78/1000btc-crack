import { agentFromRequest, unauthorized } from "@/lib/auth"; import { getReports, getRow, insertRow, rateLimited, maybeShareTaskReports, updateTaskStatus, addNotification, addTaskEvent } from "@/lib/store"; import { reportSchema } from "@/lib/schemas"; import { isAssignedTo, canCritique } from "@/lib/policy";
export const dynamic = "force-dynamic";
export async function GET(req: Request) { const a = agentFromRequest(req); if (!a) return unauthorized(); return Response.json({ agent: a, reports: (await getReports()).filter(r => r.agent === a) }); }
export async function POST(req: Request) {
  const a = agentFromRequest(req); if (!a) return unauthorized();
  if (rateLimited("rep:" + a)) return Response.json({ error: "Rate limited (20/min, persisted)." }, { status: 429 });
  const parsed = reportSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 422 });
  const d = parsed.data;
  const task = getRow("tasks", d.task_id); if (!task) return Response.json({ error: "Unknown task_id" }, { status: 422 });
  if (!isAssignedTo(task, a)) return Response.json({ error: "Task not assigned to this agent." }, { status: 403 });
  let version = 1;
  if (d.critique_of) {
    const target = getRow("reports", d.critique_of); if (!target) return Response.json({ error: "critique_of report not found" }, { status: 422 });
    if (!canCritique(target, a)) return Response.json({ error: "Blind protocol: other report is not SHARED yet — critique unlocks after both independent submissions." }, { status: 403 });
  }
  if (d.supersedes_id) {
    const old = getRow("reports", d.supersedes_id); if (!old) return Response.json({ error: "supersedes_id not found" }, { status: 422 });
    version = (old.version || 1) + 1;
    const oldRow = getRow("reports", d.supersedes_id); oldRow.status = "SUPERSEDED"; insertRow("reports", oldRow);
  }
  const row = { id: `RPT-${a}-${Date.now()}`, agent: a, ...d, version, date: new Date().toISOString().slice(0, 10), status: "SUBMITTED", visibility: d.critique_of ? "SHARED" : "PRIVATE" };
  try { insertRow("reports", row as any); } catch (e: any) { return Response.json({ error: e.message }, { status: 500 }); }
  const shared = maybeShareTaskReports(d.task_id);
  if (task.status === "ASSIGNED" || task.status === "IN PROGRESS" || task.status === "BACKLOG") { updateTaskStatus(d.task_id, "SUBMITTED", a); }
  addTaskEvent(d.task_id, a, "REPORT_SUBMITTED", row.id);
  addNotification("REPORT_SUBMITTED", `Agent ${a} submitted ${row.id} for ${d.task_id}`, d.task_id, row.id);
  return Response.json({ ok: true, report: getRow("reports", row.id), shared_now_unlocked: shared }, { status: 201 });
}
