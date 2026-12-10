import { getHypotheses } from "@/lib/store"; import { workstreams } from "@/lib/seed";
export const dynamic="force-dynamic";
export default async function Page(){ const hyps=await getHypotheses();
 return <div><h1 className="text-2xl font-bold">Research</h1><p className="text-lab-muted text-sm mt-1">Statuses: UNTESTED · UNDER INVESTIGATION · SUPPORTED · VERIFIED · DISPROVEN. Evidence labels: PROVEN / REPRODUCED / SUPPORTED / HYPOTHESIS / DISPROVEN / UNKNOWN.</p>
 <div className="grid md:grid-cols-2 gap-4 mt-4">{workstreams.map(w=>{const hs=hyps.filter(h=>h.workstream===w);return <section key={w} className="panel"><h2 className="font-bold">{w}</h2>{hs.length?hs.map(h=><div key={h.id} className="mt-2 border-t border-lab-line pt-2"><span className="badge">{h.status}</span> <span className="badge">{h.evidence_label}</span> <b>{h.id}: {h.title}</b><p className="text-sm text-neutral-400">{h.statement}</p></div>):<p className="text-sm text-lab-muted mt-1">No hypothesis filed yet.</p>}</section>})}</div></div>;
}
