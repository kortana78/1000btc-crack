import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "fs";
import { dirname, join } from "path";
import { seedTargets, seedTasks, seedReports, seedExperiments, seedFindings, seedSources, seedHypotheses } from "./seed";
import type { Target, Task, Report, Experiment, Finding, Source, Hypothesis, AgentId, TaskEvent, Notification, Review } from "./types";

/**
 * SQLite store with VERSIONED MIGRATIONS. No silent fallback:
 * - Fresh DBs are created + seeded by migration v1/v3 (deterministic, tracked in schema_migrations).
 * - Existing DBs are preserved (INSERT OR IGNORE).
 * - Any query failure THROWS — callers return 500; /api/health reports real connectivity.
 * Empty tables return [] (never seeds at read time).
 */
function resolveDbPath(): string {
  if (process.env.SQLITE_PATH) return process.env.SQLITE_PATH;
  const bundled = join(process.cwd(), "data", "lab.db");
  if (process.env.VERCEL) {
    // /var/task is read-only on Vercel: copy the bundled snapshot to /tmp (writable) once per instance.
    const tmp = "/tmp/lab.db";
    try {
      const { existsSync, copyFileSync } = require("fs");
      if (!existsSync(tmp) && existsSync(bundled)) copyFileSync(bundled, tmp);
    } catch { /* fall through: fresh seed in /tmp */ }
    return tmp;
  }
  return bundled;
}
const DB_PATH = resolveDbPath();
export const dbMode = "sqlite";
const now = () => new Date().toISOString();
type Row = Record<string, any>;
const COLLECTIONS = ["targets", "tasks", "reports", "experiments", "findings", "sources", "hypotheses"];
const SEEDS: Record<string, Row[]> = { targets: seedTargets as any, tasks: seedTasks as any, reports: seedReports as any, experiments: seedExperiments as any, findings: seedFindings as any, sources: seedSources as any, hypotheses: seedHypotheses as any };

let cached: InstanceType<typeof DatabaseSync> | null = (globalThis as any).__labdb || null;
function hasCol(c: any, t: string, col: string) { return (c.prepare(`PRAGMA table_info(${t})`).all() as any[]).some(r => r.name === col); }
function migrate(c: any) {
  c.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at TEXT NOT NULL)`);
  const applied = new Set((c.prepare(`SELECT version FROM schema_migrations`).all() as any[]).map(r => r.version));
  const mark = (v: string) => c.prepare(`INSERT OR IGNORE INTO schema_migrations VALUES (?,?)`).run(v, now());
  if (!applied.has("001")) {
    for (const t of COLLECTIONS) c.exec(`CREATE TABLE IF NOT EXISTS ${t} (id TEXT PRIMARY KEY, data TEXT NOT NULL)`);
    const t0 = now();
    for (const [t, rows] of Object.entries(SEEDS)) {
      const ins = c.prepare(`INSERT OR IGNORE INTO ${t} (id, data) VALUES (?,?)`);
      for (const r of rows) ins.run(String(r.id), JSON.stringify(r));
    }
    mark("001");
  }
  if (!applied.has("002")) {
    for (const t of COLLECTIONS) { for (const col of ["created_at", "updated_at"]) if (!hasCol(c, t, col)) c.exec(`ALTER TABLE ${t} ADD COLUMN ${col} TEXT`); }
    c.exec(`UPDATE targets SET created_at=COALESCE(created_at, '${now()}'), updated_at=COALESCE(updated_at, '${now()}')`);
    mark("002");
  }
  if (!applied.has("003")) {
    c.exec(`CREATE TABLE IF NOT EXISTS task_events (id TEXT PRIMARY KEY, task_id TEXT, agent TEXT, event TEXT, detail TEXT, created_at TEXT, data TEXT)`);
    c.exec(`CREATE TABLE IF NOT EXISTS notifications (id TEXT PRIMARY KEY, kind TEXT, task_id TEXT, report_id TEXT, message TEXT, created_at TEXT, data TEXT)`);
    c.exec(`CREATE TABLE IF NOT EXISTS reviews (id TEXT PRIMARY KEY, report_id TEXT, decision TEXT, comment TEXT, director TEXT, created_at TEXT, data TEXT)`);
    c.exec(`CREATE TABLE IF NOT EXISTS rate_limits (k TEXT, ts INTEGER)`);
    c.exec(`CREATE INDEX IF NOT EXISTS idx_rate ON rate_limits(k,ts)`);
    c.exec(`CREATE INDEX IF NOT EXISTS idx_events_task ON task_events(task_id)`);
    // seed targets 1..160 (preserve existing #140 etc.)
    const ins = c.prepare(`INSERT OR IGNORE INTO targets (id, data) VALUES (?,?)`);
    for (const r of seedTargets) ins.run(String(r.id), JSON.stringify(r));
    mark("003");
  }
}
function db() {
  if (cached) return cached;
  mkdirSync(dirname(DB_PATH), { recursive: true });
  const conn: any = new DatabaseSync(DB_PATH);
  migrate(conn);
  cached = conn; (globalThis as any).__labdb = conn;
  return conn;
}
export function healthCheck() {
  const c = db();
  const counts: Record<string, number> = {};
  for (const t of COLLECTIONS) counts[t] = (c.prepare(`SELECT COUNT(*) c FROM ${t}`).get() as any).c;
  const migrations = (c.prepare(`SELECT version, applied_at FROM schema_migrations ORDER BY version`).all() as any[]);
  return { ok: true, db: dbMode, path: DB_PATH, counts, migrations };
}
// ---- normalization for records created before Phase 2 ----
const normTask = (t: any): Task => ({ claimed_by: null, claimed_at: null, blocked_reason: null, ...t });
const normReport = (r: any): Report => ({ visibility: r.visibility || "PUBLIC", supersedes_id: r.supersedes_id ?? null, critique_of: r.critique_of ?? null, status: r.status || "SUBMITTED", version: r.version || 1, ...r });
const normTarget = (t: any): Target => ({ exposure: t.exposure || "UNKNOWN", pubkey_tx_ref: t.pubkey_tx_ref ?? null, pubkey_exposed: t.pubkey_exposed ?? null, reward_btc: t.reward_btc ?? null, provenance: t.provenance || {}, ...t });
const normFinding = (f: any): Finding => ({ visibility: f.visibility || "PUBLIC", task_id: f.task_id ?? null, ...f });
const normExp = (e: any): Experiment => ({ task_id: e.task_id || "", target_id: e.target_id ?? null, hypothesis_id: e.hypothesis_id ?? null, input_hash: e.input_hash || "", git_sha: e.git_sha || "", curve: e.curve || "", interval: e.interval || "", operations: e.operations || "", ...e });

function all<T>(table: string, norm: (r: any) => T): T[] {
  const ord = table === "targets" || table === "sources" ? "CAST(id AS INTEGER)" : "rowid";
  return (db().prepare(`SELECT data FROM ${table} ORDER BY ${ord}`).all() as any[]).map(r => norm(JSON.parse(r.data)));
}
export const getTargets = async () => all<Target>("targets", normTarget);
export const getTasks = async () => all<Task>("tasks", normTask);
export const getReports = async () => all<Report>("reports", normReport);
export const getExperiments = async () => all<Experiment>("experiments", normExp);
export const getFindings = async () => all<Finding>("findings", normFinding);
export const getSources = async () => all<Source>("sources", r => r);
export const getHypotheses = async () => all<Hypothesis>("hypotheses", r => r);

export function getRow(table: string, id: string): any | null {
  const r = db().prepare(`SELECT data FROM ${table} WHERE id=?`).get(id) as any;
  return r ? JSON.parse(r.data) : null;
}
export function insertRow(table: string, row: Row) {
  const ts = now();
  const cols = hasCol(db(), table, "created_at");
  if (cols && ["targets", "tasks", "reports", "experiments", "findings"].includes(table))
    db().prepare(`INSERT OR REPLACE INTO ${table} (id, data, created_at, updated_at) VALUES (?,?,?,?)`).run(String(row.id), JSON.stringify(row), ts, ts);
  else db().prepare(`INSERT OR REPLACE INTO ${table} (id, data) VALUES (?,?)`).run(String(row.id), JSON.stringify(row));
}
export function addTaskEvent(task_id: string, agent: string, event: string, detail = "") {
  const e: TaskEvent = { id: `EVT-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, task_id, agent, event, detail, created_at: now() };
  db().prepare(`INSERT INTO task_events (id,task_id,agent,event,detail,created_at,data) VALUES (?,?,?,?,?,?,?)`).run(e.id, task_id, agent, event, detail, e.created_at, JSON.stringify(e));
  return e;
}
export function listTaskEvents(task_id?: string): TaskEvent[] {
  const rows = task_id ? db().prepare(`SELECT data FROM task_events WHERE task_id=? ORDER BY created_at`).all(task_id) : db().prepare(`SELECT data FROM task_events ORDER BY created_at DESC LIMIT 100`).all();
  return (rows as any[]).map(r => JSON.parse(r.data));
}
export function addNotification(kind: string, message: string, task_id: string | null = null, report_id: string | null = null) {
  const n: Notification = { id: `NTF-${Date.now()}`, kind, task_id, report_id, message, created_at: now() };
  db().prepare(`INSERT INTO notifications (id,kind,task_id,report_id,message,created_at,data) VALUES (?,?,?,?,?,?,?)`).run(n.id, kind, task_id, report_id, message, n.created_at, JSON.stringify(n));
  return n;
}
export function listNotifications() { return (db().prepare(`SELECT data FROM notifications ORDER BY created_at DESC LIMIT 50`).all() as any[]).map(r => JSON.parse(r.data) as Notification); }
export function addReview(report_id: string, decision: string, comment: string) {
  const r: Review = { id: `REV-${Date.now()}`, report_id, decision, comment, director: "DIRECTOR", created_at: now() };
  db().prepare(`INSERT INTO reviews (id,report_id,decision,comment,director,created_at,data) VALUES (?,?,?,?,?,?,?)`).run(r.id, report_id, decision, comment, r.director, r.created_at, JSON.stringify(r));
  return r;
}
export function listReviews() { return (db().prepare(`SELECT data FROM reviews ORDER BY created_at DESC`).all() as any[]).map(r => JSON.parse(r.data) as Review); }
export function updateTaskStatus(id: string, status: string, agent = "DIRECTOR", blocked_reason: string | null = null): boolean {
  const t = getRow("tasks", id); if (!t) return false;
  t.status = status; if (status === "BLOCKED") t.blocked_reason = blocked_reason; else if (blocked_reason !== null) t.blocked_reason = blocked_reason;
  insertRow("tasks", t); addTaskEvent(id, agent, "STATUS_" + status, blocked_reason || "");
  return true;
}
export function claimTask(id: string, agent: AgentId): boolean {
  const t = getRow("tasks", id); if (!t) return false;
  t.claimed_by = agent; t.claimed_at = now(); if (t.status === "ASSIGNED" || t.status === "BACKLOG") t.status = "IN PROGRESS";
  insertRow("tasks", t); addTaskEvent(id, agent, "CLAIMED", "");
  return true;
}
/** Blind protocol: if both agents have submitted for a BOTH-task, PRIVATES become SHARED. Returns shared report ids. */
export function maybeShareTaskReports(taskId: string): string[] {
  const reps = all<Report>("reports", normReport).filter(r => r.task_id === taskId && !r.critique_of);
  const agents = new Set(reps.map(r => r.agent));
  if (!(agents.has("ALPHA") && agents.has("BETA"))) return [];
  const shared: string[] = [];
  for (const r of reps) if (r.visibility === "PRIVATE") { const row = getRow("reports", r.id); row.visibility = "SHARED"; if (row.status === "SUBMITTED") row.status = "SHARED"; insertRow("reports", row); shared.push(r.id); }
  return shared;
}
export function rateLimited(key: string, limit = 20, windowMs = 60_000): boolean {
  const c = db(); const from = Date.now() - windowMs;
  c.prepare(`DELETE FROM rate_limits WHERE ts < ?`).run(from);
  const n = (c.prepare(`SELECT COUNT(*) c FROM rate_limits WHERE k=?`).get(key) as any).c;
  if (n >= limit) return true;
  c.prepare(`INSERT INTO rate_limits VALUES (?,?)`).run(key, Date.now());
  return false;
}
