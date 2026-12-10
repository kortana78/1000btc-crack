import Link from "next/link";
import { getTargets,getTasks,getReports,getHypotheses,getFindings,getExperiments,dbEnabled } from "@/lib/store";
export const dynamic="force-dynamic";
export default async function Home(){
  const [targets,tasks,reports,hyps,findings,exps]=await Promise.all([getTargets(),getTasks(),getReports(),getHypotheses(),getFindings(),getExperiments()]);
  const target=targets[0];
  const open=hyps.filter(h=>h.status!=="DISPROVEN");
  const disproven=hyps.filter(h=>h.status==="DISPROVEN");
  const latest=(d:any)=>[...d].sort((a,b)=>String(b.date||b.created_at||"").localeCompare(String(a.date||a.created_at||"")))[0];
  return <div className="space-y-6">
    <section>
      <h1 className="text-3xl md:text-4xl font-bold">1000 BTC <span className="text-lab-accent">CRACK</span></h1>
      <p className="text-lab-muted mt-1 font-mono text-sm">Understand the construction. Find the weakness. Break the puzzle.</p>
      <p className="mt-3 max-w-3xl text-neutral-300">Central coordination platform for collaborative AI-assisted cryptanalysis of the historical Bitcoin Puzzle (1,000 BTC). Recover a valid private key for a deliberately published puzzle target and cryptographically verify the recovery — or rigorously disprove the hypotheses along the way. <span className="badge">{dbEnabled?"DB: Supabase/Postgres":"DB: seeded fallback (configure Supabase — see README)"}</span></p>
    </section>
    <div className="grid md:grid-cols-3 gap-4">
      <div className="panel"><h2 className="font-mono text-xs text-lab-muted">CURRENT ACTIVE TARGET</h2>
        {target?<><p className="text-xl mt-1">Puzzle #{target.puzzle}</p><p className="text-sm text-neutral-400">{target.reward_btc} BTC reward · ~{target.bits}-bit interval · {target.verified?"VERIFIED":"UNVERIFIED — fields pending independent verification"}</p><Link href="/targets">Open target database →</Link></>:<p className="text-sm mt-2">No target seeded.</p>}</div>
      <div className="panel"><h2 className="font-mono text-xs text-lab-muted">RESEARCH STAGE</h2><p className="mt-2 text-sm">Stage 1 — Construction reconstruction &amp; dataset audit. Tasks 001–004 assigned; no generator claim endorsed.</p><p className="text-sm mt-2 text-lab-muted">Last research update: {latest(reports)?.date||latest(findings)?.created_at||"—"}</p></div>
      <div className="panel"><h2 className="font-mono text-xs text-lab-muted">ACTIVITY (live counts)</h2><p className="font-mono text-sm mt-2">Reports {reports.length} · Tasks {tasks.length} · Experiments {exps.length} · Findings {findings.length} · Hypotheses {hyps.length}</p><p className="text-xs text-lab-muted mt-1">Counts are computed from stored records — never fabricated.</p></div>
    </div>
    <div className="grid md:grid-cols-2 gap-4">
      <section className="panel"><h2 className="font-bold mb-2">Latest findings</h2>{findings.slice(-5).reverse().map(f=><div key={f.id} className="border-b border-lab-line py-2"><span className="badge">{f.evidence_label}</span> <b>{f.title}</b> <span className="text-lab-muted text-xs">({f.agent})</span><p className="text-sm text-neutral-400">{f.claim}</p></div>)}</section>
      <section className="panel"><h2 className="font-bold mb-2">Recent reports — Alpha &amp; Beta</h2>{[...reports].reverse().slice(0,5).map(r=><div key={r.id} className="border-b border-lab-line py-2"><span className="badge">AGENT {r.agent}</span> <Link href="/reports">{r.title}</Link><p className="text-xs text-lab-muted">{r.date} · {r.task_id} · evidence: {r.evidence_label}</p></div>)}</section>
      <section className="panel"><h2 className="font-bold mb-2">Open hypotheses</h2>{open.map(h=><p key={h.id} className="text-sm py-1"><span className="badge">{h.status}</span> <b>{h.id}</b> — {h.title}</p>)}<h3 className="font-bold mt-3">Disproved</h3>{disproven.length?disproven.map(h=><p key={h.id}>{h.id}</p>):<p className="text-sm text-lab-muted">None yet. Failed experiments will be recorded here and in Experiments.</p>}</section>
      <section className="panel"><h2 className="font-bold mb-2">Active experiments &amp; next priorities</h2>{exps.length?exps.map(e=><p key={e.id} className="text-sm">{e.id} — {e.title} ({e.result})</p>):<p className="text-sm text-lab-muted">No experiments submitted yet.</p>}<ol className="list-decimal ml-5 mt-3 text-sm space-y-1"><li>TASK-001 Alpha: construction reconstruction</li><li>TASK-002 Beta: RCKangaroo source audit</li><li>TASK-004 Beta: independent GLV/bounded-DLP audit</li><li>TASK-003 Alpha: verified dataset</li></ol><Link href="/tasks">Task Center →</Link></section>
    </div>
  </div>;
}
