-- 1000 BTC CRACK — SQLite schema (node:sqlite, file: data/lab.db)
-- Each collection is a table: id PRIMARY KEY + data JSON record.
CREATE TABLE IF NOT EXISTS targets    (id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS tasks      (id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS reports    (id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS experiments(id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS findings   (id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sources    (id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS hypotheses (id TEXT PRIMARY KEY, data TEXT NOT NULL);
-- Seeded automatically from lib/seed.ts on first run if tables are empty.
-- Inspect locally: sqlite3 data/lab.db "SELECT id FROM tasks;"
