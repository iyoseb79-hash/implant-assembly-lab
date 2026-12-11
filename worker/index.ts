import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { kinds, type Comment, type Kind, type Session, type State, type Submission } from "../src/lab/types";
import { assess, initial, models, rules, snapshot, version } from "./models";

type Actor = { tenant: string; room: string; user: string; label: string; role: Session["role"]; title: string; demo: boolean };
type Env = { Bindings: { DB: D1Database }; Variables: { actor: Actor } };
type C = Context<Env>;
type Work = { state: string; revision: number; version: string };
type Saved = { id: string; version: string; results: string; submitted_at: string };
type Note = { kind: Kind; draft: string; published: string; updated_at: string; published_at: string | null };
const app = new Hono<Env>().basePath("/api");
const uuid = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value);
const kindOf = (value: string): Kind | undefined => kinds.find(k => k === value);
const bad = (c: C, error: string, status: 400 | 401 | 403 | 404 | 409 = 400) => c.json({ error }, status);
const parse = (c: C) => c.req.json<Record<string, unknown>>().then(body => body && typeof body === "object" && !Array.isArray(body) ? body : {}).catch(() => ({} as Record<string, unknown>));
const record = (row: Saved): Submission => ({ id: row.id, version: row.version, at: row.submitted_at, results: JSON.parse(row.results) });
const db = (c: C) => c.env.DB;
const actor = (c: C) => c.get("actor");
const person = (c: C) => { const a = actor(c); return [a.tenant, a.room, a.user] as const; };
const previewEnabled = (c: C) => db(c).prepare("SELECT enabled FROM lab_preview WHERE enabled=1").first();
const findSaved = (c: C) => db(c).prepare("SELECT * FROM lab_submissions WHERE tenant=? AND room=? AND student=?").bind(...person(c)).first<Saved>();
const notes = async (c: C, id: string) => (await db(c).prepare("SELECT kind,draft,published,updated_at,published_at FROM lab_comments WHERE submission=?").bind(id).all<Note>()).results;

app.use("*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  c.header("X-Robots-Tag", "noindex");
  if (c.req.method === "POST" && !/^application\/json(?:;|$)/i.test(c.req.header("content-type") ?? "")) return bad(c, "요청 형식을 확인해 주세요.");
  await next();
});
app.use("*", bodyLimit({ maxSize: 16_384 }));
app.get("/health", c => c.json({ ok: true }));

app.post("/preview", async c => {
  if (c.req.header("x-baze-user") || c.req.header("x-baze-tenant") || !await previewEnabled(c)) return bad(c, "팩트챗에서 수업 구성원으로 접속해 주세요.", 403);
  const token = crypto.randomUUID(), tenant = `preview:${token}`;
  await db(c).batch([
    db(c).prepare("INSERT INTO lab_classes VALUES (?, 'practice', '치과임플란트기공학')").bind(tenant),
    db(c).prepare("INSERT INTO lab_members VALUES (?, 'practice', 'student', '가상 학생', 'student'), (?, 'practice', 'teacher', '가상 교수자', 'teacher')").bind(tenant, tenant),
  ]);
  return c.json({ token });
});

app.use("*", async (c, next) => {
  let user = c.req.header("x-baze-user"), tenant = c.req.header("x-baze-tenant");
  let room = c.req.header("x-lab-room") ?? "";
  let demo = false;
  if (!user && !tenant) {
    const token = c.req.header("x-lab-preview");
    const enabled = await previewEnabled(c);
    if (!enabled) return bad(c, "등록된 수업 구성원만 열 수 있어요. 팩트챗 로그인과 수업 등록 여부를 확인해 주세요.", 401);
    if (!uuid(token)) return c.req.path === "/api/session" && c.req.method === "GET" ? c.json({ preview: true }) : bad(c, "미리보기 세션을 먼저 열어 주세요.", 401);
    demo = true;
    tenant = `preview:${token}`;
    user = c.req.path.startsWith("/api/teacher/") || c.req.header("x-lab-view") === "teacher" ? "teacher" : "student";
    room = "practice";
  }
  if (!user || !tenant || (!demo && tenant.startsWith("preview:"))) return bad(c, "수업 접근 권한을 확인해 주세요.", 403);
  const membership = await db(c).prepare(`SELECT m.room,m.label,m.role,r.title FROM lab_members m JOIN lab_classes r USING(tenant,room)
    WHERE m.tenant=? AND m.user_id=? AND (?='' OR m.room=?) ORDER BY m.room LIMIT 1`).bind(tenant, user, room, room).first<Pick<Actor, "room" | "label" | "role" | "title">>();
  if (!membership) return demo && c.req.path === "/api/session" && c.req.method === "GET" ? c.json({ preview: true }) : bad(c, "등록된 수업 구성원만 이용할 수 있어요.", demo ? 401 : 403);
  c.set("actor", { ...membership, tenant, user, demo });
  await next();
});

app.get("/session", async c => {
  const a = actor(c);
  const rooms = (await db(c).prepare(`SELECT m.room AS id,r.title FROM lab_members m JOIN lab_classes r USING(tenant,room)
    WHERE m.tenant=? AND m.user_id=? ORDER BY r.title`).bind(a.tenant, a.user).all<{ id: string; title: string }>()).results;
  return c.json({ label: a.label, role: a.role, room: a.title, demo: a.demo, roomId: a.room, rooms });
});

app.use("/student/*", async (c, next) => actor(c).role === "student" ? next() : bad(c, "학생만 조립할 수 있어요.", 403));
app.use("/teacher/*", async (c, next) => actor(c).role === "teacher" ? next() : bad(c, "담당 교수자만 열 수 있어요.", 403));

async function readWork(c: C) {
  const stmt = db(c).prepare("SELECT state,revision,version FROM lab_progress WHERE tenant=? AND room=? AND student=?").bind(...person(c));
  const existing = await stmt.first<Work>();
  if (existing) return existing;
  await db(c).prepare("INSERT OR IGNORE INTO lab_progress(tenant,room,student,version,state) VALUES (?,?,?,?,?)").bind(...person(c), version, JSON.stringify(initial())).run();
  const work = await stmt.first<Work>();
  if (!work) throw new Error("Progress unavailable");
  return work;
}
async function studentData(c: C) {
  const work = await readWork(c), saved = await findSaved(c);
  // Query only published wording for students; unpublished text is never serialized.
  const visible = saved ? (await db(c).prepare("SELECT kind,published FROM lab_comments WHERE submission=? AND published_at IS NOT NULL").bind(saved.id).all<Pick<Note, "kind" | "published">>()).results : [];
  return { state: JSON.parse(work.state) as State, revision: work.revision, submission: saved ? record(saved) : null, comments: Object.fromEntries(visible.map(n => [n.kind, n.published])), models: models(saved?.version ?? work.version) };
}
app.get("/student/work", async c => c.json(await studentData(c)));

app.get("/student/asset/:kind", async c => {
  const kind = kindOf(c.req.param("kind"));
  if (!kind) return bad(c, "모형을 찾을 수 없어요.", 404);
  const work = await readWork(c);
  const state = JSON.parse(work.state) as State;
  if (state[kind].state !== "완료") return bad(c, "조립을 먼저 완료해 주세요.", 403);
  return c.json(rules(work.version, kind).asset);
});

app.post("/student/action/:kind", async c => {
  const kind = kindOf(c.req.param("kind"));
  const b = await parse(c);
  if (!kind || !uuid(b.id) || !Number.isSafeInteger(b.revision)) return bad(c, "요청을 확인해 주세요.");
  const id = b.id;
  const receipt = db(c).prepare("SELECT request FROM lab_receipts WHERE tenant=? AND room=? AND student=? AND request=?").bind(...person(c), id);
  if (await receipt.first()) return c.json(await studentData(c));
  if (await findSaved(c)) return bad(c, "확정 제출은 수정할 수 없어요.", 409);
  const work = await readWork(c);
  if (work.revision !== b.revision) return c.json({ error: "다른 화면에서 기록이 바뀌었어요. 최신 기록을 다시 불러왔어요.", current: await studentData(c) }, 409);
  const r = rules(work.version, kind), state = JSON.parse(work.state) as State, p = state[kind];
  if (b.type === "place" || b.type === "remove") {
    const slot = typeof b.slot === "string" ? b.slot : "";
    if (!r.model.slots.some(s => s.id === slot)) return bad(c, "배치할 슬롯을 선택해 주세요.");
    if (b.type === "remove") {
      if (!p.placed[slot]) return bad(c, "이 슬롯은 이미 비어 있어요.");
      delete p.placed[slot];
    } else {
      const part = r.model.parts.find(p => p.id === b.part);
      if (!part) return bad(c, "부품을 먼저 선택해 주세요.");
      if (p.placed[slot]) return bad(c, "이 슬롯의 부품을 먼저 제거하세요.");
      const old = Object.keys(p.placed).find(s => p.placed[s].part === part.id);
      if (old) delete p.placed[old];
      p.placed[slot] = { part: part.id, order: ++p.serial };
    }
    p.state = "진행 중";
    p.last = [];
  } else if (b.type === "check") {
    p.last = assess(r, p);
    p.checks++;
    p.state = p.last.length ? "진행 중" : "완료";
    p.hadError ||= p.last.length > 0;
    for (const issue of p.last) {
      const existing = p.totals.find(t => t.type === issue.type && t.part === issue.part);
      if (existing) existing.count++; else p.totals.push({ ...issue, count: 1 });
    }
  } else if (b.type === "hint") {
    if (!p.hadError || p.state === "완료") return bad(c, "오답 피드백을 받은 뒤 힌트를 열 수 있어요.", 409);
    const issue = p.last[0] ?? p.totals[0];
    p.hint = r.hints[issue.type];
    p.hintUsed = true;
  } else return bad(c, "지원하지 않는 조작이에요.");

  const guard = "tenant=? AND room=? AND student=? AND revision=? AND NOT EXISTS(SELECT 1 FROM lab_submissions s WHERE s.tenant=lab_progress.tenant AND s.room=lab_progress.room AND s.student=lab_progress.student)";
  const [insert] = await db(c).batch([
    db(c).prepare(`INSERT OR IGNORE INTO lab_receipts SELECT tenant,room,student,? FROM lab_progress WHERE ${guard}`).bind(id, ...person(c), work.revision),
    db(c).prepare(`UPDATE lab_progress SET state=?,revision=revision+1 WHERE ${guard} AND changes()=1`).bind(JSON.stringify(state), ...person(c), work.revision),
  ]);
  if (!insert.meta.changes && !await receipt.first()) return c.json({ error: "기록이 바뀌었어요. 최신 배치를 확인해 주세요.", current: await studentData(c) }, 409);
  return c.json(await studentData(c));
});

app.post("/student/submit", async c => {
  if (await findSaved(c)) return c.json(await studentData(c));
  const work = await readWork(c);
  const state = JSON.parse(work.state) as State;
  if (!kinds.every(k => state[k].state === "완료" && assess(rules(work.version, k), state[k]).length === 0)) return c.json({ error: "두 유지형의 조립 확인을 모두 통과해야 제출할 수 있어요.", current: await studentData(c) }, 409);
  await db(c).prepare(`INSERT OR IGNORE INTO lab_submissions(id,tenant,room,student,version,results,submitted_at)
    SELECT ?,tenant,room,student,version,?,? FROM lab_progress WHERE tenant=? AND room=? AND student=? AND revision=?`)
    .bind(crypto.randomUUID(), JSON.stringify(snapshot(state)), new Date().toISOString(), ...person(c), work.revision).run();
  const current = await studentData(c);
  if (!current.submission) return c.json({ error: "배치가 변경됐어요. 조립 상태를 다시 확인해 주세요.", current }, 409);
  return c.json(current);
});

app.get("/student/results/:id", async c => {
  const data = await studentData(c);
  if (data.submission?.id !== c.req.param("id")) return bad(c, "이 제출을 열 수 없어요.", 404);
  return c.json(data);
});

app.get("/teacher/roster", async c => {
  const a = actor(c);
  const { results } = await db(c).prepare(`SELECT m.user_id AS student,m.label,p.state,s.id AS submitted
    FROM lab_members m LEFT JOIN lab_progress p ON p.tenant=m.tenant AND p.room=m.room AND p.student=m.user_id
    LEFT JOIN lab_submissions s ON s.tenant=m.tenant AND s.room=m.room AND s.student=m.user_id
    WHERE m.tenant=? AND m.room=? AND m.role='student' ORDER BY m.label,m.user_id`).bind(a.tenant, a.room).all<{ student: string; label: string; state: string | null; submitted: string | null }>();
  return c.json(results.map(({ state, ...r }) => {
    const current = state ? JSON.parse(state) as State : initial();
    return { ...r, status: { screw: current.screw.state, cement: current.cement.state } };
  }));
});

function teacherRecord(c: C, id: string) {
  const a = actor(c);
  return db(c).prepare(`SELECT s.*,m.label FROM lab_submissions s JOIN lab_members m ON s.tenant=m.tenant AND s.room=m.room AND s.student=m.user_id
    WHERE s.id=? AND s.tenant=? AND s.room=? AND m.role='student'`).bind(id, a.tenant, a.room).first<Saved & { label: string }>();
}
const commentsFor = (rows: Note[]) => Object.fromEntries(rows.map(n => [n.kind, { draft: n.draft, published: n.published, updated: n.updated_at, publishedAt: n.published_at } satisfies Comment]));
app.get("/teacher/results/:id", async c => {
  const row = await teacherRecord(c, c.req.param("id"));
  if (!row) return bad(c, "이 제출을 열 수 없어요.", 404);
  return c.json({ label: row.label, submission: record(row), models: models(row.version), comments: commentsFor(await notes(c, row.id)) });
});

app.post("/teacher/results/:id/:kind", async c => {
  const row = await teacherRecord(c, c.req.param("id")), kind = kindOf(c.req.param("kind"));
  if (!row || !kind) return bad(c, "이 제출을 열 수 없어요.", 404);
  const b = await parse(c), text = typeof b.text === "string" ? b.text.trim() : "", publish = b.mode === "publish";
  if ((!publish && b.mode !== "draft") || !text || text.length > 2000) return bad(c, "코멘트를 1~2,000자로 입력해 주세요.");
  const now = new Date().toISOString();
  await db(c).prepare(`INSERT INTO lab_comments(submission,kind,teacher,draft,published,updated_at,published_at) VALUES (?,?,?,?,?,?,?)
    ON CONFLICT(submission,kind) DO UPDATE SET teacher=excluded.teacher,draft=excluded.draft,updated_at=excluded.updated_at,
      published=CASE WHEN excluded.published_at IS NULL THEN lab_comments.published ELSE excluded.published END,
      published_at=COALESCE(excluded.published_at, lab_comments.published_at)`)
    .bind(row.id, kind, actor(c).user, text, publish ? text : "", now, publish ? now : null).run();
  return c.json(commentsFor(await notes(c, row.id)));
});

app.notFound(c => bad(c, "요청한 화면을 찾을 수 없어요.", 404));
app.onError((error, c) => {
  console.error(JSON.stringify({ event: "lab_failure", method: c.req.method, error: error.name }));
  return c.json({ error: "연결을 확인하고 다시 시도해 주세요." }, 500);
});
export default app;
