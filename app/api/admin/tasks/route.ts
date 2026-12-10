import { isAdmin } from "@/lib/auth"; import { insertRow, updateTaskStatus } from "@/lib/store"; import { taskSchema } from "@/lib/schemas"; import { z } from "zod";
export const dynamic = "force-dynamic";
const deny = () => Response.json({ error: "Unauthorized admin. Provide ADMIN_TOKEN as Bearer (server env only)." }, { status: 401 });
export async function POST(req: Request) {
  if (!isAdmin(req)) return deny();
  const p = taskSchema.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "Validation failed", details: p.error.flatten() }, { status: 422 });
  const row = { ...p.data, created_at: new Date().toISOString().slice(0, 10) };
  try { insertRow("tasks", row as any); } catch (e: any) { return Response.json({ error: e.message }, { status: 500 }); }
  console.log(`[admin-task] ${row.id} -> ${row.assigned_agent} [${row.status}]`);
  return Response.json({ ok: true, task: row }, { status: 201 });
}
export async function PATCH(req: Request) {
  if (!isAdmin(req)) return deny();
  const p = z.object({ id: z.string(), status: z.enum(["BACKLOG", "ASSIGNED", "IN PROGRESS", "SUBMITTED", "UNDER REVIEW", "ACCEPTED", "REJECTED", "BLOCKED"]) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "Validation failed", details: p.error.flatten() }, { status: 422 });
  if (!updateTaskStatus(p.data.id, p.data.status)) return Response.json({ error: "Task not found" }, { status: 404 });
  console.log(`[admin-task-status] ${p.data.id} -> ${p.data.status}`);
  return Response.json({ ok: true, id: p.data.id, status: p.data.status });
}
