import { agentFromRequest, unauthorized } from "@/lib/auth"; import { insertRow, rateLimited } from "@/lib/store"; import { findingSchema } from "@/lib/schemas";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  const a = agentFromRequest(req); if (!a) return unauthorized();
  if (rateLimited("fnd:" + a)) return Response.json({ error: "Rate limited (20/min)." }, { status: 429 });
  const parsed = findingSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 422 });
  const row = { id: `FND-${a}-${Date.now()}`, agent: a, ...parsed.data, created_at: new Date().toISOString().slice(0, 10) };
  try { insertRow("findings", row as any); } catch (e: any) { return Response.json({ error: e.message }, { status: 500 }); }
  console.log(`[finding] agent=${a} id=${row.id} evidence=${row.evidence_label}`);
  return Response.json({ ok: true, finding: row }, { status: 201 });
}
