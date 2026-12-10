"use client";
import { useState } from "react";

export default function AdminPanel({ reports, tasks }: { reports: any[]; tasks: any[] }) {
  const [token, setToken] = useState(""); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const [promptOut, setPromptOut] = useState("");
  const hdr = () => ({ "Content-Type": "application/json", Authorization: `Bearer ${token}` });
  async function createTask(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg(""); const fd = new FormData(e.currentTarget); const g = (k: string) => String(fd.get(k) || "");
    const payload = { id: g("id"), title: g("title"), description: g("description"), assigned_agent: g("assigned_agent"), priority: g("priority"), questions: g("questions").split("\n").filter(Boolean), deliverables: g("deliverables").split("\n").filter(Boolean), dependencies: g("dependencies").split(",").map(s => s.trim()).filter(Boolean), status: g("status"), deadline: g("deadline") || null, related_reports: [] };
    try { const r = await fetch("/api/admin/tasks", { method: "POST", headers: hdr(), body: JSON.stringify(payload) }); const j = await r.json(); setMsg(r.ok ? `Created ${j.task.id}` : `Error ${r.status}: ${j.error || ""}`); }
    catch (err: any) { setMsg(err.message); } finally { setBusy(false); }
  }
  async function review(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg(""); const fd = new FormData(e.currentTarget); const g = (k: string) => String(fd.get(k) || "");
    try { const r = await fetch("/api/admin/reports", { method: "PATCH", headers: hdr(), body: JSON.stringify({ report_id: g("report_id"), decision: g("decision"), comment: g("comment") }) }); const j = await r.json(); setMsg(r.ok ? `Review recorded: ${j.report.id} -> ${j.report.status}/${j.report.visibility}` : `Error ${r.status}: ${j.error || JSON.stringify(j)}`); }
    catch (err: any) { setMsg(err.message); } finally { setBusy(false); }
  }
  async function genPrompt(taskId: string) {
    setMsg(""); try { const r = await fetch(`/api/admin/prompt?task_id=${encodeURIComponent(taskId)}`, { headers: { Authorization: `Bearer ${token}` } }); const j = await r.json(); setPromptOut(r.ok ? j.prompt : `Error ${r.status}: ${j.error || ""}`); } catch (err: any) { setPromptOut(err.message); }
  }
  async function setStatus(id: string, status: string) {
    try { const r = await fetch(`/api/admin/tasks`, { method: "PATCH", headers: hdr(), body: JSON.stringify({ id, status }) }); const j = await r.json(); setMsg(r.ok ? JSON.stringify(j) : `Error ${r.status}: ${j.error || ""}`); } catch (err: any) { setMsg(err.message); }
  }
  return <div className="space-y-4 mt-4">
    <label className="block text-sm">Admin token (server env only — director browser tab)<input type="password" value={token} onChange={e => setToken(e.target.value)} placeholder="ADMIN_TOKEN" /></label>

    <div className="panel"><h2 className="font-bold mb-2">Review a report (accept → PUBLIC · reject · request revision)</h2>
      <form onSubmit={review} className="space-y-2">
        <select name="report_id" required>{reports.map(r => <option key={r.id} value={r.id}>{r.id} — {r.agent} · {r.task_id} · {r.visibility}/{r.status} — {r.title.slice(0, 60)}</option>)}</select>
        <div className="grid md:grid-cols-2 gap-2"><select name="decision"><option>ACCEPTED</option><option>REJECTED</option><option>REVISION_REQUESTED</option></select><input name="comment" placeholder="Review comment / decision reasoning (recorded permanently)" /></div>
        <button className="primary" disabled={busy || !token}>Record review</button>
      </form></div>

    <div className="panel"><h2 className="font-bold mb-2">Generate complete research prompt for a task</h2>
      <div className="flex flex-wrap gap-2">{tasks.map(t => <button key={t.id} onClick={() => genPrompt(t.id)} className="badge">{t.id} ({t.assigned_agent})</button>)}</div>
      {promptOut && <><pre className="whitespace-pre-wrap mt-3 max-h-80 overflow-auto">{promptOut}</pre><button className="primary mt-2" onClick={() => navigator.clipboard.writeText(promptOut)}>Copy prompt</button></>}
    </div>

    <div className="panel"><h2 className="font-bold mb-2">Create task / follow-up</h2>
      <form onSubmit={createTask} className="space-y-2">
        <div className="grid md:grid-cols-3 gap-2"><input name="id" required placeholder="ID e.g. TASK-006" /><select name="assigned_agent"><option>ALPHA</option><option>BETA</option><option>BOTH</option></select><select name="priority"><option>MEDIUM</option><option>HIGH</option><option>CRITICAL</option><option>LOW</option></select></div>
        <input name="title" required placeholder="Title" /><textarea name="description" rows={3} required placeholder="Research description" />
        <textarea name="questions" rows={3} placeholder="Research questions — one per line" /><textarea name="deliverables" rows={2} placeholder="Deliverables — one per line" />
        <div className="grid md:grid-cols-3 gap-2"><input name="dependencies" placeholder="Dependencies (comma-sep IDs)" /><input name="deadline" placeholder="Deadline YYYY-MM-DD (optional)" /><select name="status"><option>BACKLOG</option><option>ASSIGNED</option><option>IN PROGRESS</option></select></div>
        <button className="primary" disabled={busy || !token}>Create task</button>
      </form></div>

    <div className="panel"><h2 className="font-bold mb-2">Advance task status</h2>
      <div className="flex flex-wrap gap-2">{tasks.map(t => <span key={t.id} className="flex gap-1 items-center border border-lab-line rounded px-2 py-1 text-xs font-mono">{t.id}{["UNDER REVIEW", "ACCEPTED", "REJECTED"].map(s => <button key={s} onClick={() => setStatus(t.id, s)} className="underline text-lab-accent">{s}</button>)}</span>)}</div></div>
    {msg && <pre className="whitespace-pre-wrap">{msg}</pre>}
  </div>;
}
