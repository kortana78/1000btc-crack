import { getReports } from "@/lib/store"; import Markdown from "@/components/Markdown";
export const dynamic="force-dynamic";
export default async function Page({searchParams}:{searchParams:{agent?:string}}){ let reports=await getReports(); if(searchParams.agent) reports=reports.filter(r=>r.agent===searchParams.agent);
 return <div><h1 className="text-2xl font-bold">Reports</h1><p className="text-lab-muted text-sm mt-1">Immutable after submission; corrections are new versions. <a href="/api/agent/reports">API</a> · <a href="/submit">Web submission form</a></p>
 <form className="flex gap-2 my-3 max-w-sm"><select name="agent"><option value="">All agents</option><option value="ALPHA">Agent Alpha</option><option value="BETA">Agent Beta</option></select><button className="primary">Filter</button></form>
 {reports.map(r=><article key={r.id} className="panel mt-4"><div className="flex flex-wrap gap-2 items-center"><span className="badge">AGENT {r.agent}</span><span className="badge">{r.evidence_label}</span><span className="badge">v{r.version} · {r.status}</span><span className="text-xs text-lab-muted">{r.date} · {r.task_id} · confidence {r.confidence}/5</span></div>
 <h2 className="text-lg font-bold mt-2">{r.title}</h2><p className="text-sm text-neutral-300">{r.summary}</p><Markdown text={r.body_md}/>
 <div className="grid md:grid-cols-2 gap-3 text-xs mt-3 text-neutral-400"><p><b>Reproducibility:</b> {r.reproducibility}</p><p><b>Limitations:</b> {r.limitations}</p><p><b>Counterexamples tested:</b> {r.counterexamples}</p><p><b>Next steps:</b> {r.next_steps}</p></div>
 {r.citations.length>0&&<p className="text-xs mt-2">Citations: {r.citations.map(c=><a key={c} href={c} target="_blank" rel="noreferrer" className="mr-2 font-mono">{c}</a>)}</p>}</article>)}
 {reports.length===0&&<p className="mt-4 text-lab-muted">No reports match.</p>}</div>;
}
