-- Idempotent standalone migration. Shared account references; no edits to existing scores or users.
CREATE TABLE IF NOT EXISTS ring_solo_best(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,elapsed_ms INTEGER NOT NULL CHECK(elapsed_ms>=65000),achieved_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS ring_solo_rank ON ring_solo_best(elapsed_ms,achieved_at,user_id);
CREATE TABLE IF NOT EXISTS ring_solo_attempts(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,nonce_hash TEXT NOT NULL,started_at INTEGER NOT NULL,active_since INTEGER,accumulated_ms INTEGER NOT NULL DEFAULT 0,finished_at INTEGER,elapsed_ms INTEGER);
