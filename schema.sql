CREATE TABLE IF NOT EXISTS lab_classes (
  tenant TEXT NOT NULL, room TEXT NOT NULL, title TEXT NOT NULL,
  PRIMARY KEY (tenant, room)
);
CREATE TABLE IF NOT EXISTS lab_members (
  tenant TEXT NOT NULL, room TEXT NOT NULL, user_id TEXT NOT NULL, label TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('student','teacher')),
  PRIMARY KEY (tenant, room, user_id),
  FOREIGN KEY (tenant, room) REFERENCES lab_classes(tenant, room)
);
CREATE TABLE IF NOT EXISTS lab_progress (
  tenant TEXT NOT NULL, room TEXT NOT NULL, student TEXT NOT NULL, version TEXT NOT NULL,
  state TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (tenant, room, student),
  FOREIGN KEY (tenant, room, student) REFERENCES lab_members(tenant, room, user_id)
);
CREATE TABLE IF NOT EXISTS lab_submissions (
  id TEXT PRIMARY KEY, tenant TEXT NOT NULL, room TEXT NOT NULL, student TEXT NOT NULL,
  version TEXT NOT NULL, results TEXT NOT NULL, submitted_at TEXT NOT NULL,
  UNIQUE (tenant, room, student),
  FOREIGN KEY (tenant, room, student) REFERENCES lab_members(tenant, room, user_id)
);
CREATE TABLE IF NOT EXISTS lab_comments (
  submission TEXT NOT NULL REFERENCES lab_submissions(id), kind TEXT NOT NULL,
  teacher TEXT NOT NULL, draft TEXT NOT NULL, published TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL, published_at TEXT,
  PRIMARY KEY (submission, kind)
);
-- Only idempotency keys: no action payload, timestamp, placement history or grades.
CREATE TABLE IF NOT EXISTS lab_receipts (
  tenant TEXT NOT NULL, room TEXT NOT NULL, student TEXT NOT NULL, request TEXT NOT NULL,
  PRIMARY KEY (tenant, room, student, request),
  FOREIGN KEY (tenant, room, student) REFERENCES lab_progress(tenant, room, student)
);
CREATE TABLE IF NOT EXISTS lab_preview (enabled INTEGER PRIMARY KEY CHECK (enabled = 1));
