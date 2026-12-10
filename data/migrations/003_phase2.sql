-- v3: Phase 2 — task events, notifications, reviews, persistent rate limits
CREATE TABLE IF NOT EXISTS task_events   (id TEXT PRIMARY KEY, task_id TEXT, agent TEXT, event TEXT, detail TEXT, created_at TEXT, data TEXT);
CREATE TABLE IF NOT EXISTS notifications (id TEXT PRIMARY KEY, kind TEXT, task_id TEXT, report_id TEXT, message TEXT, created_at TEXT, data TEXT);
CREATE TABLE IF NOT EXISTS reviews       (id TEXT PRIMARY KEY, report_id TEXT, decision TEXT, comment TEXT, director TEXT, created_at TEXT, data TEXT);
CREATE TABLE IF NOT EXISTS rate_limits   (k TEXT, ts INTEGER);
CREATE INDEX IF NOT EXISTS idx_rate ON rate_limits(k, ts);
CREATE INDEX IF NOT EXISTS idx_events_task ON task_events(task_id);
-- v3 also seeds targets 1..160 (INSERT OR IGNORE from lib/seed.ts; existing records preserved)
