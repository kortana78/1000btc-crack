import { getTasks } from "@/lib/store";
export const dynamic="force-dynamic";
export default async function Page({searchParams}:{searchParams:{agent?:string;status?:string}}){
 let tasks=await getTasks();
 if(searchParams.agent) tasks=tasks.filter(t=>t.assigned_agent===searchParams.agent||t.assigned_agent==="BOTH");
 if(searchParams.status) tasks=tasks.filter(t=>t.status===searchParams.status);
 return <div><h1 className="text-2xl font-bold">Task Center</h1><p className="text-lab-muted text-sm mt-1">Research director assigns work here. Agents retrieve via <code className="font-mono text-lab-accent">GET /api/agent/tasks</code>. Statuses: BACKLOG → ASSIGNED → IN PROGRESS → SUBMITTED → UNDER REVIEW → ACCEPTED / REJECTED / BLOCKED.</p>
 <form className="flex gap-2 my-3 max-w-lg"><select name="agent"><option value="">All agents</option><option>ALPHA</option><option>BETA</option></select><select name="status"><option value="">All statuses</option>{["BACKLOG","ASSIGNED","IN PROGRESS","SUBMITTED","UNDER REVIEW","ACCEPTED","REJECTED","BLOCKED"].map(s=><option key={s}>{s}</option>)}</select><button className="primary">Filter</button></form>
 {tasks.map(t=><section key={t.id} className="panel mt-3"><div className="flex flex-wrap gap-2"><span className="badge">{t.status}</span><span className="badge">{t.priority}</span><span className="badge">AGENT {t.assigned_agent}</span>{(t as any).claimed_by && <span className="badge">CLAIMED BY {(t as any).claimed_by}</span>}<span className="text-xs text-lab-muted">{t.created_at}{t.deadline?" · deadline "+t.deadline:""}</span></div>{t.status==="BLOCKED" && (t as any).blocked_reason && <p className="text-xs text-red-300 mt-1">Blocked: {(t as any).blocked_reason}</p>}
 <h2 className="font-bold mt-1">{t.id} — {t.title}</h2><p className="text-sm text-neutral-300">{t.description}</p>
 <div className="grid md:grid-cols-3 gap-3 text-xs mt-2"><div><b>Research questions</b><ul className="list-disc ml-4">{t.questions.map(q=><li key={q}>{q}</li>)}</ul></div><div><b>Deliverables</b><ul className="list-disc ml-4">{t.deliverables.map(q=><li key={q}>{q}</li>)}</ul></div><div><b>Dependencies:</b> {t.dependencies.join(", ")||"none"}<br/><b>Related reports:</b> {t.related_reports.join(", ")||"none yet"}</div></div></section>)}
 </div>;
}
