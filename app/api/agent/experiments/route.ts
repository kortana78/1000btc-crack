import { agentFromRequest, unauthorized } from "@/lib/auth"; import { insertRow, rateLimited, getRow, addTaskEvent, addNotification } from "@/lib/store"; import { experimentSchema } from "@/lib/schemas"; import { isAssignedTo } from "@/lib/policy";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  const a = agentFromRequest(req); if (!a) return unauthorized();
  if (rateLimited("exp:" + a)) return Response.json({ error: "Rate limited (20/min, persisted)." }, { status: 429 });
  const parsed = experimentSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 422 });
  const task = getRow("tasks", parsed.data.task_id); if (!task) return Response.json({ error: "Unknown task_id" }, { status: 422 });
  if (!isAssignedTo(task, a)) return Response.json({ error: "Task not assigned to this agent." }, { status: 403 });
  const row = { id: `EXP-${a}-${Date.now()}`, agent: a, ...parsed.data, date: new Date().toISOString().slice(0, 10) };
  try { insertRow("experiments", row as any); } catch (e: any) { return Response.json({ error: e.message }, { status: 500 }); }
  addTaskEvent(row.task_id, a, "EXPERIMENT_SUBMITTED", `${row.id} result=${row.result}`);
  addNotification("EXPERIMENT_SUBMITTED", `Agent ${a} submitted ${row.id} (${row.result}) for ${row.task_id}`, row.task_id, null);
  return Response.json({ ok: true, experiment: row }, { status: 201 });
}
