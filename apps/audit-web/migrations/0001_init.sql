-- Day 27 Fusion Audit Workspace D1 Schema
CREATE TABLE IF NOT EXISTS audit_reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  idempotency_key TEXT UNIQUE NOT NULL,
  member_id TEXT NOT NULL,
  flag_id TEXT NOT NULL,
  seq TEXT NOT NULL,
  cam TEXT NOT NULL,
  track_id TEXT NOT NULL,
  frame INTEGER NOT NULL,
  verdict TEXT NOT NULL CHECK(verdict IN ('Confirm', 'Reject', 'Uncertain')),
  finding TEXT NOT NULL,
  evidence_source TEXT NOT NULL DEFAULT 'web_local_zip',
  evidence_ref TEXT NOT NULL DEFAULT '',
  review_status TEXT NOT NULL DEFAULT 'submitted',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS budget_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  view_key TEXT UNIQUE NOT NULL, -- seq:track_id:cam:frame (re-viewing does not charge again)
  member_id TEXT NOT NULL,
  seq TEXT NOT NULL,
  track_id TEXT NOT NULL,
  cam TEXT NOT NULL,
  frame INTEGER NOT NULL,
  event_type TEXT NOT NULL DEFAULT 'view_open',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS assignment_status (
  assignment_id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('pending', 'in_progress', 'done', 'cross_checked')),
  updated_by TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
