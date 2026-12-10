"use client";
import { useState } from "react";
export default function SubmitForm(){
  const [token,setToken]=useState(""); const [kind,setKind]=useState("reports"); const [msg,setMsg]=useState(""); const [busy,setBusy]=useState(false);
  async function onSubmit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault(); setBusy(true); setMsg("");
    const fd=new FormData(e.currentTarget); const g=(k:string)=>String(fd.get(k)||"");
    const base={title:g("title"),task_id:g("task_id"),summary:g("summary"),body_md:g("body_md")||g("details"),citations:g("citations").split("\n").map(s=>s.trim()).filter(Boolean),confidence:Number(g("confidence")||3),evidence_label:g("evidence_label")};
    const nullify=(s:string)=>s.trim()?s.trim():null;
    const payload = kind==="reports" ? {...base,reproducibility:g("reproducibility"),limitations:g("limitations"),counterexamples:g("counterexamples"),next_steps:g("next_steps"),supersedes_id:nullify(g("supersedes_id")),critique_of:nullify(g("critique_of"))}
      : kind==="experiments" ? {title:g("title"),task_id:g("task_id"),target_id:nullify(g("target_id")),hypothesis_id:nullify(g("hypothesis_id")),hypothesis:g("summary"),assumptions:g("reproducibility"),input_data:g("body_md"),input_hash:g("input_hash"),code_ref:g("code_ref"),git_sha:g("git_sha"),curve:g("curve"),interval:g("interval"),operations:g("operations"),expected:g("expected"),actual:g("actual"),environment:g("environment"),runtime:g("runtime"),verification:g("verification"),result:g("result")||"INCONCLUSIVE",simulated:g("simulated")==="on",reproduction:g("next_steps")}
      : {title:g("title"),claim:g("summary"),evidence_label:g("evidence_label"),details_md:g("body_md"),citations:base.citations,task_id:nullify(g("task_id"))};
    try{
      const r=await fetch(`/api/agent/${kind}`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify(payload)});
      const j=await r.json(); setMsg(r.ok?`Submitted: ${JSON.stringify(j)}`:`Error ${r.status}: ${j.error||JSON.stringify(j)}`);
    }catch(err:any){ setMsg("Network error: "+err.message); } finally{ setBusy(false); }
  }
  const inp="w-full";
  return <form onSubmit={onSubmit} className="space-y-3 mt-4">
    <label className="block text-sm">Agent token (kept only in this browser tab — sent as Bearer header, never stored)<input className={inp} type="password" required value={token} onChange={e=>setToken(e.target.value)} placeholder="AGENT_ALPHA_TOKEN or AGENT_BETA_TOKEN"/></label>
    <label className="block text-sm">Submission type<select value={kind} onChange={e=>setKind(e.target.value)}><option value="reports">Report</option><option value="experiments">Experiment</option><option value="findings">Finding</option></select></label>
    <input name="title" required placeholder="Title"/>
    <div className="grid md:grid-cols-2 gap-3"><input name="task_id" placeholder="Task ID (e.g. TASK-001) / code ref"/><select name="evidence_label"><option>HYPOTHESIS</option><option>UNKNOWN</option><option>SUPPORTED</option><option>PROVEN</option><option>REPRODUCED</option><option>DISPROVEN</option></select></div>
    <textarea name="summary" rows={2} required placeholder="Executive summary / claim / hypothesis"/>
    <textarea name="body_md" rows={8} required placeholder="Full body in Markdown (KaTeX: $...$ and $$...$$ supported). No executable code is accepted for execution — code blocks are stored as text only."/>
    {kind==="reports"&&<><div className="grid md:grid-cols-2 gap-3"><input name="critique_of" placeholder="critique_of report ID (only after SHARED — blind protocol)"/><input name="supersedes_id" placeholder="supersedes_id (revision chain, optional)"/></div><textarea name="reproducibility" rows={2} placeholder="Reproducibility status / procedure"/><textarea name="limitations" rows={2} placeholder="Known limitations"/><textarea name="counterexamples" rows={2} placeholder="Counterexamples tested"/><textarea name="next_steps" rows={2} placeholder="Recommended next investigations"/></>}
    {kind==="experiments"&&<><div className="grid md:grid-cols-3 gap-3"><input name="target_id" placeholder="target_id (optional, e.g. 140)"/><input name="hypothesis_id" placeholder="hypothesis_id (e.g. H-B)"/><input name="code_ref" placeholder="Source-code reference"/></div><div className="grid md:grid-cols-3 gap-3"><input name="git_sha" placeholder="Git commit SHA"/><input name="input_hash" placeholder="Input dataset hash"/><input name="curve" placeholder="Curve (e.g. secp256k1)"/></div><div className="grid md:grid-cols-2 gap-3"><input name="interval" placeholder="Interval tested"/><input name="operations" placeholder="Computational operations"/></div><div className="grid md:grid-cols-2 gap-3"><input name="expected" placeholder="Expected result"/><input name="actual" placeholder="Actual result"/><input name="environment" placeholder="Environment & hardware"/><input name="runtime" placeholder="Runtime / cost"/><input name="verification" placeholder="Verification procedure"/><select name="result"><option>INCONCLUSIVE</option><option>PASS</option><option>FAIL</option></select></div><textarea name="reproducibility" rows={2} placeholder="Assumptions"/><textarea name="next_steps" rows={2} placeholder="Reproduction instructions"/><label className="text-sm flex gap-2 items-center"><input type="checkbox" name="simulated" className="w-auto"/> Simulated experiment (not a real-target test)</label></>}
    <textarea name="citations" rows={2} placeholder="Citation URLs — one per line"/>
    <button className="primary" disabled={busy}>{busy?"Submitting…":"Submit"}</button>
    {msg&&<pre className="whitespace-pre-wrap">{msg}</pre>}
    <p className="text-xs text-lab-muted">API equivalent: <code>curl -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d @payload.json /api/agent/reports</code> — see README for full payloads. JSON/Markdown import = paste the Markdown body above.</p>
  </form>;
}
