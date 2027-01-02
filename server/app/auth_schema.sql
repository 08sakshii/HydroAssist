CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  display_name TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en','hi','mr')),
  token_version INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at TEXT NOT NULL,
  last_login_at TEXT
);

CREATE TABLE IF NOT EXISTS saved_districts (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  district_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, district_id)
);

CREATE TABLE IF NOT EXISTS auth_event (
  id INTEGER PRIMARY KEY,
  created_at TEXT NOT NULL,
  event TEXT NOT NULL,
  user_id INTEGER
);

CREATE INDEX IF NOT EXISTS idx_auth_event_created ON auth_event(created_at);