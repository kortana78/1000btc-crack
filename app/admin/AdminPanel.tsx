"use client";
import { useState } from "react";
export default function AdminPanel(){
  const [token,setToken]=useState(""); const [msg,setMsg]=useState(""); const [busy,setBusy]=useState(false);
  async function create(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault(); setBusy(true); setMsg(""); const fd=new FormData(e.currentTarget); const g=(k:string)=>String(fd.get(k)||"");
    const payload={id:g("id"),title:g("title"),description:g("description"),assigned_agent:g("assigned_agent"),priority:g("priority"),questions:g("questions").split("\n").filter(Boolean),deliverables:g("deliverables").split("\n").filter(Boolean),dependencies:g("dependencies").split(",").map(s=>s.trim()).filter(Boolean),status:g("status"),deadline:g("deadline")||null,related_reports:[]};
    try{ const r=await fetch("/api/admin/tasks",{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify(payload)}); const j=await r.json(); setMsg(r.ok?`Created: ${JSON.stringify(j)}`:`Error ${r.status}: ${j.error||""}`); if(r.ok) e.currentTarget.reset(),setToken(token); }
    catch(err:any){ setMsg(err.message);} finally{setBusy(false);} }
  async function setStatus(id:string,status:string){ setMsg(""); try{ const r=await fetch(`/api/admin/tasks`,{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify({id,status})}); const j=await r.json(); setMsg(r.ok?JSON.stringify(j):`Error ${r.status}: ${j.error||""}`);}catch(err:any){setMsg(err.message);} }
  return <div className="space-y-4 mt-4">
    <label className="block text-sm">Admin token (ADMIN_TOKEN — browser tab only)<input type="password" value={token} onChange={e=>setToken(e.target.value)} placeholder="ADMIN_TOKEN"/></label>
    <div className="panel"><h2 className="font-bold mb-2">Create task</h2>
    <form onSubmit={create} className="space-y-2">
      <div className="grid md:grid-cols-3 gap-2"><input name="id" required placeholder="ID e.g. TASK-006"/><select name="assigned_agent"><option>ALPHA</option><option>BETA</option><option>BOTH</option></select><select name="priority"><option>MEDIUM</option><option>HIGH</option><option>CRITICAL</option><option>LOW</option></select></div>
      <input name="title" required placeholder="Title"/><textarea name="description" rows={3} required placeholder="Research description"/>
      <textarea name="questions" rows={3} placeholder="Research questions — one per line"/><textarea name="deliverables" rows={2} placeholder="Deliverables — one per line"/>
      <div className="grid md:grid-cols-3 gap-2"><input name="dependencies" placeholder="Dependencies (comma-sep IDs)"/><input name="deadline" placeholder="Deadline YYYY-MM-DD (optional)"/><select name="status"><option>BACKLOG</option><option>ASSIGNED</option><option>IN PROGRESS</option></select></div>
      <button className="primary" disabled={busy||!token}>{busy?"Creating…":"Create task"}</button>
    </form></div>
    <div className="panel"><h2 className="font-bold mb-2">Review / advance task status</h2><p className="text-xs text-lab-muted mb-2">Enter admin token above, then PATCH status. Refresh /tasks to see results.</p>
    <div className="flex flex-wrap gap-2">{["TASK-001","TASK-002","TASK-003","TASK-004","TASK-005"].map(id=><span key={id} className="flex gap-1 items-center border border-lab-line rounded px-2 py-1 text-xs font-mono">{id}
      {["IN PROGRESS","UNDER REVIEW","ACCEPTED","REJECTED","BLOCKED"].map(s=><button key={s} onClick={()=>setStatus(id,s)} className="underline text-lab-accent">{s}</button>)}</span>)}</div></div>
    {msg&&<pre className="whitespace-pre-wrap">{msg}</pre>}
  </div>;
}
