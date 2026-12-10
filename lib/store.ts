import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "fs";
import { dirname, join } from "path";
import { seedTargets, seedTasks, seedReports, seedExperiments, seedFindings, seedSources, seedHypotheses } from "./seed";
import type { Target, Task, Report, Experiment, Finding, Source, Hypothesis } from "./types";

/**
 * Database: SQLite (built-in node:sqlite, zero dependencies).
 * File: $SQLITE_PATH or <project>/data/lab.db — created + seeded on first use.
 * Locally this file is durable. On Vercel (ephemeral FS) it re-seeds per instance —
 * commit/export data/lab.db or move to a persistent volume for long-term records.
 * Each collection is a real table (id PRIMARY KEY) storing the record as JSON in `data`.
 * Schema: data/schema.sql
 */
const DB_PATH = process.env.SQLITE_PATH || join(process.cwd(), "data", "lab.db");
export const dbMode = "sqlite";

type Row = Record<string, unknown>;
const TABLES: Record<string, Row[]> = {
  targets: seedTargets as unknown as Row[], tasks: seedTasks as unknown as Row[],
  reports: seedReports as unknown as Row[], experiments: seedExperiments as unknown as Row[],
  findings: seedFindings as unknown as Row[], sources: seedSources as unknown as Row[],
  hypotheses: seedHypotheses as unknown as Row[],
};
const ORDER: Record<string, string> = { targets: "CAST(id AS INTEGER)", sources: "CAST(id AS INTEGER)" };

let cached: InstanceType<typeof DatabaseSync> | null = (globalThis as any).__labdb || null;
function db() {
  if (cached) return cached;
  mkdirSync(dirname(DB_PATH), { recursive: true });
  const conn = new DatabaseSync(DB_PATH);
  for (const t of Object.keys(TABLES)) conn.exec(`CREATE TABLE IF NOT EXISTS ${t} (id TEXT PRIMARY KEY, data TEXT NOT NULL)`);
  for (const [t, rows] of Object.entries(TABLES)) {
    const n = (conn.prepare(`SELECT COUNT(*) AS c FROM ${t}`).get() as any).c as number;
    if (n === 0) {
      const ins = conn.prepare(`INSERT OR IGNORE INTO ${t} (id, data) VALUES (?, ?)`);
      for (const r of rows) ins.run(String(r.id), JSON.stringify(r));
    }
  }
  cached = conn; (globalThis as any).__labdb = conn;
  return conn;
}
function all<T>(table: string): T[] {
  const ord = ORDER[table] || "rowid";
  return (db().prepare(`SELECT data FROM ${table} ORDER BY ${ord}`).all() as any[]).map((r) => JSON.parse(r.data) as T);
}
export const getTargets = async () => all<Target>("targets");
export const getTasks = async () => all<Task>("tasks");
export const getReports = async () => all<Report>("reports");
export const getExperiments = async () => all<Experiment>("experiments");
export const getFindings = async () => all<Finding>("findings");
export const getSources = async () => all<Source>("sources");
export const getHypotheses = async () => all<Hypothesis>("hypotheses");

export function insertRow(table: string, row: Row) {
  db().prepare(`INSERT OR REPLACE INTO ${table} (id, data) VALUES (?, ?)`).run(String(row.id), JSON.stringify(row));
}
export function updateTaskStatus(id: string, status: string): boolean {
  const conn = db();
  const r = conn.prepare(`SELECT data FROM tasks WHERE id = ?`).get(id) as any;
  if (!r) return false;
  const task = JSON.parse(r.data); task.status = status;
  insertRow("tasks", task); return true;
}
const rateMap = new Map<string, number[]>();
export function rateLimited(key: string, limit = 20, windowMs = 60_000): boolean {
  const now = Date.now(); const arr = (rateMap.get(key) || []).filter((t) => now - t < windowMs);
  if (arr.length >= limit) return true; arr.push(now); rateMap.set(key, arr); return false;
}
