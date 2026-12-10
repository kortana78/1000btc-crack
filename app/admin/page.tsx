import AdminPanel from "./AdminPanel";
import { getReports,getTasks } from "@/lib/store";
export const dynamic="force-dynamic";
export default async function Page(){ const [reports,tasks]=await Promise.all([getReports(),getTasks()]);
 return <div><h1 className="text-2xl font-bold">Administrator</h1><p className="text-lab-muted text-sm mt-1">Public pages are readable without auth. Creating/advancing tasks requires ADMIN_TOKEN (sent as Bearer header; never stored). Report review queue = latest submissions below; mark tasks UNDER REVIEW → ACCEPTED/REJECTED after checking evidence labels.</p>
 <AdminPanel/>
 <div className="grid md:grid-cols-2 gap-4 mt-6">
  <section className="panel"><h2 className="font-bold">Tasks ({tasks.length})</h2>{tasks.map(t=><p key={t.id} className="text-sm mt-1"><span className="badge">{t.status}</span> {t.id} — {t.title} ({t.assigned_agent})</p>)}</section>
  <section className="panel"><h2 className="font-bold">Report review queue ({reports.length})</h2>{[...reports].reverse().map(r=><p key={r.id} className="text-sm mt-1"><span className="badge">{r.evidence_label}</span> {r.title} <span className="text-lab-muted">({r.agent}, {r.date})</span></p>)}</section>
 </div></div>;
}
