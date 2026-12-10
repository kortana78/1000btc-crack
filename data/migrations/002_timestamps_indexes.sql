-- v2: timestamps + indexes (columns added via PRAGMA check in lib/store.ts for old DBs)
ALTER TABLE targets     ADD COLUMN created_at TEXT; ALTER TABLE targets     ADD COLUMN updated_at TEXT;
ALTER TABLE tasks       ADD COLUMN created_at TEXT; ALTER TABLE tasks       ADD COLUMN updated_at TEXT;
ALTER TABLE reports     ADD COLUMN created_at TEXT; ALTER TABLE reports     ADD COLUMN updated_at TEXT;
ALTER TABLE experiments ADD COLUMN created_at TEXT; ALTER TABLE experiments ADD COLUMN updated_at TEXT;
ALTER TABLE findings    ADD COLUMN created_at TEXT; ALTER TABLE findings    ADD COLUMN updated_at TEXT;
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(created_at);
CREATE INDEX IF NOT EXISTS idx_reports_task ON reports(data);
