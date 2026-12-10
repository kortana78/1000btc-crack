import { agentFromRequest, unauthorized } from "@/lib/auth"; import { insertRow, rateLimited } from "@/lib/store"; import { experimentSchema } from "@/lib/schemas";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  const a = agentFromRequest(req); if (!a) return unauthorized();
  if (rateLimited("exp:" + a)) return Response.json({ error: "Rate limited (20/min)." }, { status: 429 });
  const parsed = experimentSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 422 });
  const row = { id: `EXP-${a}-${Date.now()}`, agent: a, ...parsed.data, date: new Date().toISOString().slice(0, 10) };
  try { insertRow("experiments", row as any); } catch (e: any) { return Response.json({ error: e.message }, { status: 500 }); }
  console.log(`[experiment] agent=${a} id=${row.id} result=${row.result} simulated=${row.simulated}`);
  return Response.json({ ok: true, experiment: row }, { status: 201 });
}
