-- Writable app database for Assistant logging. Separate from hydroassist.db
-- (which is read-only, built by the Python pipeline).
-- A users table can be added later; no user id or IP is stored now.

CREATE TABLE IF NOT EXISTS query_log (
  id INTEGER PRIMARY KEY,
  created_at TEXT NOT NULL,
  conversation_id TEXT,
  turn_index INTEGER,
  language TEXT NOT NULL CHECK (language IN ('en','hi','mr')),
  question TEXT NOT NULL,
  intent TEXT NOT NULL,
  params TEXT,
  answered_by TEXT NOT NULL CHECK (answered_by IN ('rules','llm','template')),
  refused INTEGER NOT NULL DEFAULT 0 CHECK (refused IN (0,1)),
  clarified INTEGER NOT NULL DEFAULT 0 CHECK (clarified IN (0,1)),
  latency_ms INTEGER
);

CREATE INDEX IF NOT EXISTS idx_query_log_created ON query_log(created_at);