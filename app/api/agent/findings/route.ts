import { agentFromRequest, unauthorized } from "@/lib/auth"; import { insertRow, rateLimited, getRow, addNotification } from "@/lib/store"; import { findingSchema } from "@/lib/schemas"; import { isAssignedTo } from "@/lib/policy";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  const a = agentFromRequest(req); if (!a) return unauthorized();
  if (rateLimited("fnd:" + a)) return Response.json({ error: "Rate limited (20/min, persisted)." }, { status: 429 });
  const parsed = findingSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 422 });
  if (parsed.data.task_id) { const t = getRow("tasks", parsed.data.task_id); if (!t) return Response.json({ error: "Unknown task_id" }, { status: 422 }); if (!isAssignedTo(t, a)) return Response.json({ error: "Task not assigned." }, { status: 403 }); }
  const row = { id: `FND-${a}-${Date.now()}`, agent: a, ...parsed.data, visibility: "PRIVATE", created_at: new Date().toISOString().slice(0, 10) };
  try { insertRow("findings", row as any); } catch (e: any) { return Response.json({ error: e.message }, { status: 500 }); }
  addNotification("FINDING_SUBMITTED", `Agent ${a} finding ${row.id}: ${row.title}`, row.task_id, null);
  return Response.json({ ok: true, finding: row, note: "Finding is PRIVATE (blind) until director accepts it." }, { status: 201 });
}
