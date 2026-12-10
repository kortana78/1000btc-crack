import { agentFromRequest, unauthorized } from "@/lib/auth"; import { getTasks, getRow, claimTask, updateTaskStatus, listTaskEvents, addNotification } from "@/lib/store"; import { isOpenTask, isAssignedTo, canClaimTask, canUpdateTask } from "@/lib/policy"; import { taskUpdateSchema } from "@/lib/schemas"; import { z } from "zod";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const a = agentFromRequest(req); if (!a) return unauthorized();
  const url = new URL(req.url); const history = url.searchParams.get("history") === "1";
  const mine = (await getTasks()).filter(t => isAssignedTo(t, a));
  return Response.json({ agent: a, tasks: history ? mine : mine.filter(isOpenTask), events: history ? listTaskEvents() : undefined });
}
export async function POST(req: Request) { // claim
  const a = agentFromRequest(req); if (!a) return unauthorized();
  const p = z.object({ id: z.string().min(1) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "Validation failed", details: p.error.flatten() }, { status: 422 });
  const t = getRow("tasks", p.data.id); if (!t) return Response.json({ error: "Task not found" }, { status: 404 });
  if (!canClaimTask(t, a)) return Response.json({ error: "Cannot claim: not assigned to you, already claimed by other agent, or not open." }, { status: 403 });
  claimTask(p.data.id, a); addNotification("TASK_CLAIMED", `Agent ${a} claimed ${p.data.id}`, p.data.id, null);
  return Response.json({ ok: true, task: getRow("tasks", p.data.id) });
}
export async function PATCH(req: Request) { // status update incl BLOCKED w/ reason
  const a = agentFromRequest(req); if (!a) return unauthorized();
  const p = taskUpdateSchema.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "Validation failed", details: p.error.flatten() }, { status: 422 });
  const t = getRow("tasks", p.data.id); if (!t) return Response.json({ error: "Task not found" }, { status: 404 });
  if (!canUpdateTask(t, a)) return Response.json({ error: "Unauthorized task update: not assigned/owner or task closed." }, { status: 403 });
  if (p.data.status === "BLOCKED" && !p.data.blocked_reason) return Response.json({ error: "BLOCKED requires blocked_reason." }, { status: 422 });
  updateTaskStatus(p.data.id, p.data.status, a, p.data.blocked_reason || null);
  addNotification("TASK_" + p.data.status.replace(" ", "_"), `Agent ${a} set ${p.data.id} -> ${p.data.status}${p.data.blocked_reason ? ": " + p.data.blocked_reason : ""}`, p.data.id, null);
  return Response.json({ ok: true, task: getRow("tasks", p.data.id) });
}
