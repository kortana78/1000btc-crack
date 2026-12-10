import { isAdmin } from "@/lib/auth"; import { getRow, insertRow, addReview, addNotification, listReviews, updateTaskStatus } from "@/lib/store"; import { reviewSchema } from "@/lib/schemas";
export const dynamic = "force-dynamic";
const deny = () => Response.json({ error: "Unauthorized admin (ADMIN_TOKEN Bearer, server env only)." }, { status: 401 });
export async function GET(req: Request) { if (!isAdmin(req)) return deny(); return Response.json({ reviews: listReviews() }); }
export async function PATCH(req: Request) {
  if (!isAdmin(req)) return deny();
  const p = reviewSchema.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "Validation failed", details: p.error.flatten() }, { status: 422 });
  const r = getRow("reports", p.data.report_id); if (!r) return Response.json({ error: "Report not found" }, { status: 404 });
  addReview(r.id, p.data.decision, p.data.comment);
  if (p.data.decision === "ACCEPTED") { r.status = "ACCEPTED"; r.visibility = "PUBLIC"; }
  else if (p.data.decision === "REJECTED") { r.status = "REJECTED"; }
  else { r.status = "REVISION_REQUESTED"; }
  insertRow("reports", r);
  if (p.data.decision === "REVISION_REQUESTED") updateTaskStatus(r.task_id, "ASSIGNED", "DIRECTOR");
  addNotification("REVIEW_" + p.data.decision, `Director ${p.data.decision} ${r.id}: ${p.data.comment}`, r.task_id, r.id);
  return Response.json({ ok: true, report: getRow("reports", r.id) });
}
