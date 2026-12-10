/**
 * INTERNAL AGENT RUNNER — no tokens, local trust boundary.
 * An AI orchestrator/model running on this machine works directly against
 * data/lab.db (same SQLite tables as the web app). Model execution stays
 * OUTSIDE Next.js; this CLI is the clean interface between orchestrator and lab.
 *
 * Usage:
 *   node scripts/agent-runner.mjs tasks ALPHA|BETA
 *   node scripts/agent-runner.mjs claim ALPHA TASK-001
 *   node scripts/agent-runner.mjs context BETA
 *   node scripts/agent-runner.mjs submit-report ALPHA report.json
 *   node scripts/agent-runner.mjs submit-experiment BETA experiment.json
 *   node scripts/agent-runner.mjs critique ALPHA critique.json   (needs critique_of + shared target)
 *   node scripts/agent-runner.mjs events [TASK-001]
 */
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const db = new DatabaseSync(process.env.SQLITE_PATH || join(root, "data", "lab.db"));
const now = () => new Date().toISOString();
const get = (t, id) => { const r = db.prepare(`SELECT data FROM ${t} WHERE id=?`).get(id); return r ? JSON.parse(r.data) : null; };
const all = (t) => db.prepare(`SELECT data FROM ${t}`).all().map(r => JSON.parse(r.data));
const TS_TABLES = ["targets", "tasks", "reports", "experiments", "findings"];
function put(t, row) {
  if (TS_TABLES.includes(t)) {
    try { db.prepare(`INSERT OR REPLACE INTO ${t} (id,data,created_at,updated_at) VALUES (?,?,?,?)`).run(row.id, JSON.stringify(row), now(), now()); return; }
    catch { /* older DB without timestamp columns */ }
  }
  db.prepare(`INSERT OR REPLACE INTO ${t} (id,data) VALUES (?,?)`).run(row.id, JSON.stringify(row));
}
function event(task_id, agent, ev, detail = "") {
  const e = { id: `EVT-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, task_id, agent, event: ev, detail, created_at: now() };
  db.prepare(`INSERT INTO task_events (id,task_id,agent,event,detail,created_at,data) VALUES (?,?,?,?,?,?,?)`).run(e.id, task_id, agent, ev, detail, e.created_at, JSON.stringify(e));
}
function notify(kind, message, task_id = null, report_id = null) {
  db.prepare(`INSERT INTO notifications (id,kind,task_id,report_id,message,created_at,data) VALUES (?,?,?,?,?,?,?)`)
    .run(`NTF-${Date.now()}`, kind, task_id, report_id, message, now(), JSON.stringify({ kind, message, task_id, report_id }));
}
const isOpen = t => !["ACCEPTED", "REJECTED", "BLOCKED"].includes(t.status);
const assigned = (t, a) => t.assigned_agent === a || t.assigned_agent === "BOTH";
function maybeShare(taskId) {
  const reps = all("reports").filter(r => r.task_id === taskId && !r.critique_of);
  if (!(reps.some(r => r.agent === "ALPHA") && reps.some(r => r.agent === "BETA"))) return [];
  const shared = [];
  for (const r of reps) if ((r.visibility || "PRIVATE") === "PRIVATE") { const row = get("reports", r.id); row.visibility = "SHARED"; if (row.status === "SUBMITTED") row.status = "SHARED"; put("reports", row); shared.push(r.id); }
  return shared;
}
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));

const [cmd, a1, a2] = process.argv.slice(2);
try {
  if (cmd === "tasks") {
    const agent = a1;
    console.log(JSON.stringify(all("tasks").filter(t => assigned(t, agent) && isOpen(t)), null, 2));
  } else if (cmd === "claim") {
    const [agent, id] = [a1, a2]; const t = get("tasks", id);
    if (!t) throw new Error("Task not found");
    if (!assigned(t, agent) || !isOpen(t) || (t.claimed_by && t.claimed_by !== agent)) throw new Error("Cannot claim (assignment/ownership/open check failed)");
    t.claimed_by = agent; t.claimed_at = now(); if (["ASSIGNED", "BACKLOG"].includes(t.status)) t.status = "IN PROGRESS";
    put("tasks", t); event(id, agent, "CLAIMED"); notify("TASK_CLAIMED", `${agent} claimed ${id}`, id);
    console.log(JSON.stringify({ ok: true, task: t }));
  } else if (cmd === "context") {
    const agent = a1;
    const reports = all("reports"); const visible = reports.filter(r => r.agent === agent || ["SHARED", "PUBLIC"].includes(r.visibility || "PUBLIC"));
    console.log(JSON.stringify({ agent, blind: "Other agent PRIVATE reports hidden until both-submit (SHARED) or director ACCEPTED (PUBLIC)", my_tasks: all("tasks").filter(t => assigned(t, agent)), visible_reports: visible, hidden_other_count: reports.length - visible.length, hypotheses: all("hypotheses") }, null, 2));
  } else if (cmd === "submit-report" || cmd === "critique") {
    const agent = a1; const d = readJson(a2); const t = get("tasks", d.task_id);
    if (!t) throw new Error("Unknown task_id"); if (!assigned(t, agent)) throw new Error("Task not assigned to agent");
    let version = 1;
    if (d.supersedes_id) { const old = get("reports", d.supersedes_id); if (!old) throw new Error("supersedes_id not found"); version = (old.version || 1) + 1; old.status = "SUPERSEDED"; put("reports", old); }
    if (d.critique_of) { const tgt = get("reports", d.critique_of); if (!tgt) throw new Error("critique target not found"); if (!["SHARED", "PUBLIC"].includes(tgt.visibility || "PUBLIC") || tgt.agent === agent) throw new Error("Blind protocol: target not SHARED/PUBLIC or is own report"); }
    const row = { agent, title: d.title, task_id: d.task_id, summary: d.summary, body_md: d.body_md, citations: d.citations || [], confidence: d.confidence ?? 3, reproducibility: d.reproducibility || "", limitations: d.limitations || "", counterexamples: d.counterexamples || "", next_steps: d.next_steps || "", evidence_label: d.evidence_label || "HYPOTHESIS", supersedes_id: d.supersedes_id || null, critique_of: d.critique_of || null, id: `RPT-${agent}-${Date.now()}`, version, date: now().slice(0, 10), status: "SUBMITTED", visibility: d.critique_of ? "SHARED" : "PRIVATE" };
    put("reports", row);
    const shared = maybeShare(d.task_id);
    if (["ASSIGNED", "IN PROGRESS", "BACKLOG"].includes(t.status)) { t.status = "SUBMITTED"; put("tasks", t); }
    event(d.task_id, agent, "REPORT_SUBMITTED", row.id); notify("REPORT_SUBMITTED", `${agent} submitted ${row.id} for ${d.task_id}`, d.task_id, row.id);
    console.log(JSON.stringify({ ok: true, report: get("reports", row.id), shared_now_unlocked: shared }));
  } else if (cmd === "submit-experiment") {
    const agent = a1; const d = readJson(a2); const t = get("tasks", d.task_id);
    if (!t) throw new Error("Unknown task_id"); if (!assigned(t, agent)) throw new Error("Task not assigned to agent");
    const row = { agent, id: `EXP-${agent}-${Date.now()}`, date: now().slice(0, 10), title: d.title || "Experiment", task_id: d.task_id, target_id: d.target_id || null, hypothesis_id: d.hypothesis_id || null, hypothesis: d.hypothesis || "", assumptions: d.assumptions || "", input_data: d.input_data || "", input_hash: d.input_hash || "", code_ref: d.code_ref || "", git_sha: d.git_sha || "", curve: d.curve || "", interval: d.interval || "", operations: d.operations || "", expected: d.expected || "", actual: d.actual || "", environment: d.environment || "", runtime: d.runtime || "", verification: d.verification || "", result: d.result || "INCONCLUSIVE", simulated: d.simulated !== false, reproduction: d.reproduction || "" };
    put("experiments", row); event(d.task_id, agent, "EXPERIMENT_SUBMITTED", `${row.id} ${row.result}`); notify("EXPERIMENT_SUBMITTED", `${agent} ${row.id} (${row.result})`, d.task_id);
    console.log(JSON.stringify({ ok: true, experiment: row }));
  } else if (cmd === "submit-finding") {
    const agent = a1; const d = readJson(a2);
    if (d.task_id) { const t = get("tasks", d.task_id); if (!t) throw new Error("Unknown task_id"); if (!assigned(t, agent)) throw new Error("Task not assigned to agent"); }
    const row = { id: `FND-${agent}-${Date.now()}`, agent, title: d.title, claim: d.claim, evidence_label: d.evidence_label || "HYPOTHESIS", details_md: d.details_md || "", citations: d.citations || [], visibility: "PRIVATE", task_id: d.task_id || null, created_at: now().slice(0, 10) };
    put("findings", row); notify("FINDING_SUBMITTED", `${agent} finding ${row.id}: ${row.title}`, row.task_id);
    console.log(JSON.stringify({ ok: true, finding: row }));
  } else if (cmd === "events") {
    const rows = a1 ? db.prepare(`SELECT data FROM task_events WHERE task_id=? ORDER BY created_at`).all(a1) : db.prepare(`SELECT data FROM task_events ORDER BY created_at DESC LIMIT 50`).all();
    console.log(JSON.stringify(rows.map(r => JSON.parse(r.data)), null, 2));
  } else { console.error("commands: tasks|claim|context|submit-report|submit-experiment|submit-finding|critique|events"); process.exit(2); }
} catch (e) { console.error(JSON.stringify({ ok: false, error: e.message })); process.exit(1); }
