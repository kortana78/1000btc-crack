import { healthCheck } from "@/lib/store";
export const dynamic = "force-dynamic";
export async function GET() {
  try { const h = healthCheck(); return Response.json({ ...h, time: new Date().toISOString() }); }
  catch (e: any) { return Response.json({ ok: false, db: "sqlite", error: String(e?.message || e), time: new Date().toISOString() }, { status: 503 }); }
}
