CREATE TABLE IF NOT EXISTS daily_challenge_scores (
  day TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id),
  score INTEGER NOT NULL CHECK(score>=0),
  achieved_at INTEGER NOT NULL,
  PRIMARY KEY(day,user_id)
);
CREATE INDEX IF NOT EXISTS idx_daily_challenge_order ON daily_challenge_scores(day,score DESC,achieved_at,user_id);
CREATE TABLE IF NOT EXISTS daily_challenge_attempts (
  user_id INTEGER PRIMARY KEY REFERENCES users(id),
  day TEXT NOT NULL,
  game TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  saved_score INTEGER CHECK(saved_score IS NULL OR saved_score>=0)
);
