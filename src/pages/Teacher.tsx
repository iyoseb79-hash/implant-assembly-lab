import { ArrowRight, CircleCheck, ClipboardList, UsersRound } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { Link, useBeforeUnload, useBlocker, useParams } from "react-router";
import { useLab } from "../App";
import { request, useResource } from "../lab/client";
import { ResultBreakdown, timestamp } from "../lab/Outcome";
import { kinds, names, type Comment, type Detail, type Kind, type Roster } from "../lab/types";
import { Back, Failure, Loading, StatusBadge, useAction } from "../lab/UI";

export function TeacherHome() {
  const session = useLab();
  const r = useResource("roster", () => request<Roster[]>("/teacher/roster"));
  return <div className="stack"><header className="teacher-intro panel"><span className="square"><ClipboardList size={26}/></span><div><p className="kicker">{session.room} · 교수자{session.demo ? " 미리보기" : ""}</p><h1>실습 제출 목록</h1><p>학생별 조립 상태를 확인하고, 확정 제출에 코멘트를 남기세요.</p></div></header>
    {session.demo && <p className="demo-note"><span>미리보기</span> 이 브라우저의 가상 학생만 목록에 표시돼요.</p>}
    <section className="stack"><div className="section-head"><h2>수업 학생</h2>{r.data && <span className="micro"><UsersRound size={16} aria-hidden="true"/> {r.data.length}명</span>}</div>
      {r.error ? <Failure message={r.error} retry={r.retry}/> : !r.data ? <Loading/> : r.data.length === 0 ? <p className="panel muted">아직 이 수업에 등록된 학생이 없어요.</p> : <div className="cards">{r.data.map(row => <article className="panel roster stack" key={row.student}>
        <div className="section-head"><h3>{row.label}</h3><span className={`status ${row.submitted ? "done" : "neutral"}`}>{row.submitted ? <><CircleCheck size={15} aria-hidden="true"/> 제출 완료</> : "미제출"}</span></div>
        <dl className="placements">{kinds.map(k => <div key={k}><dt>{names[k]}</dt><dd><StatusBadge state={row.status[k]}/></dd></div>)}</dl>
        {row.submitted ? <Link className="btn" to={`/teacher/results/${row.submitted}`} aria-label={`${row.label} 결과 보기`}>결과 보기 <ArrowRight size={17} aria-hidden="true"/></Link> : <p className="muted">학생이 제출하면 상세 결과를 볼 수 있어요.</p>}
      </article>)}</div>}
    </section>
  </div>;
}

export function TeacherDetail() {
  const id = useParams().id ?? "";
  const r = useResource(id, () => request<Detail>(`/teacher/results/${encodeURIComponent(id)}`));
  return <div className="stack"><Back to="/teacher">제출 목록</Back>{r.error ? <Failure message={r.error} retry={r.retry}/> : r.data ? <Editor key={id} detail={r.data}/> : <Loading/>}</div>;
}

function Editor({ detail }: { detail: Detail }) {
  const [kind, setKind] = useState<Kind>("screw");
  const [comments, setComments] = useState(detail.comments);
  const [draft, setDraft] = useState<Record<Kind, string>>({ screw: detail.comments.screw?.draft ?? "", cement: detail.comments.cement?.draft ?? "" });
  const [saved, setSaved] = useState("");
  const buttons = useRef<Partial<Record<Kind, HTMLButtonElement | null>>>({});
  const action = useAction();
  const note = comments[kind];
  const result = detail.submission.results[kind];
  const text = draft[kind];
  const status = note?.publishedAt ? note.draft !== note.published ? "공개됨 · 미공개 수정본 있음" : "공개됨" : note ? "미공개 초안" : "작성 전";
  const dirty = kinds.some(k => draft[k].trim() !== (comments[k]?.draft ?? ""));
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname);
  useBeforeUnload(e => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });

  function save(mode: "draft" | "publish") {
    if (action.busy || !text.trim()) return;
    setSaved("");
    void action.run(mode === "draft" ? "초안 저장" : "공개", async () => {
      const next = await request<Partial<Record<Kind, Comment>>>(`/teacher/results/${detail.submission.id}/${kind}`, { text, mode });
      setComments(next);
      setDraft(old => ({ ...old, [kind]: next[kind]?.draft ?? text }));
      setSaved(mode === "draft" ? "초안을 저장했어요. 학생에게는 공개되지 않아요." : "학생에게 코멘트를 공개했어요.");
    });
  }
  function select(k: Kind) { if (!action.busy && kind !== k) { setKind(k); setSaved(""); action.clear(); } }
  function tabKeys(e: KeyboardEvent<HTMLButtonElement>) {
    if (action.busy || !["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const next = e.key === "Home" ? "screw" : e.key === "End" ? "cement" : kind === "screw" ? "cement" : "screw";
    select(next); buttons.current[next]?.focus();
  }
  return <>
    {blocker.state === "blocked" && <div className="failure"><p role="alert">저장하지 않은 코멘트가 있어요. 이 화면을 나갈까요?</p><div className="actions"><button className="btn" onClick={() => blocker.reset()}>계속 작성</button><button className="btn" onClick={() => blocker.proceed()}>저장하지 않고 나가기</button></div></div>}
    <header><p className="kicker">제출 상세 · 과제 버전 {detail.submission.version}</p><h1>{detail.label}의 실습 결과</h1><p>제출 <time dateTime={detail.submission.at}>{timestamp(detail.submission.at)}</time></p></header>
    <div className="segments" role="tablist" aria-label="유지형 선택">{kinds.map(k => <button key={k} type="button" role="tab" id={`tab-${k}`} aria-controls="teacher-result-panel" aria-selected={kind === k} tabIndex={kind === k ? 0 : -1} ref={el => { buttons.current[k] = el; }} onKeyDown={tabKeys} onClick={() => select(k)}>{names[k]}</button>)}</div>
    <article className="panel stack" id="teacher-result-panel" role="tabpanel" tabIndex={0} aria-labelledby={`tab-${kind}`}>
      <div className="section-head"><h2>{names[kind]} 제출 내용</h2><StatusBadge state={result.state}/></div>
      <ResultBreakdown model={detail.models[kind]} result={result}/>
      <section className="comment-form stack"><div className="section-head"><h3>교수자 코멘트</h3><span className={`status ${note?.publishedAt ? "done" : "neutral"}`}>{status}</span></div>
        {note?.publishedAt && <div className="inset"><b>학생에게 현재 보이는 코멘트</b><p className="comment-text">{note.published}</p></div>}
        <label className="field" htmlFor="teacher-comment"><span>{names[kind]} 코멘트</span><textarea id="teacher-comment" name="comment" autoComplete="off" rows={5} maxLength={2000} value={text} readOnly={!!action.busy} onChange={e => { const value = e.target.value; setDraft(old => ({ ...old, [kind]: value })); setSaved(""); action.clear(); }} aria-describedby="comment-help"/></label>
        <p id="comment-help" className="muted">실제 환자 자료나 식별 정보는 적지 마세요. {text.length} / 2,000자</p>
        {text.trim() !== (note?.draft ?? "") && <p className="muted">아직 저장하지 않은 변경이 있어요.</p>}
        <div role="status">{saved && <p className="success"><CircleCheck size={18} aria-hidden="true"/>{saved}</p>}</div>
        {action.failure && <Failure {...action.failure}/>}
        <div className="actions"><button className="btn" disabled={!text.trim()} aria-disabled={!!action.busy} onClick={() => save("draft")}>{action.busy === "초안 저장" ? "저장 중…" : "초안 저장"}</button><button className="btn primary" disabled={!text.trim()} aria-disabled={!!action.busy} onClick={() => save("publish")}>{action.busy === "공개" ? "공개 중…" : "학생에게 공개"}</button></div>
      </section>
    </article>
  </>;
}
