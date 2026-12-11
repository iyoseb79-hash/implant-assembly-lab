import { ArrowLeft, Check, CircleAlert, FlaskConical, GraduationCap } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { Link, NavLink } from "react-router";
import { RequestError } from "./client";
import { errors, type Issue, type Session, type Status } from "./types";

export function LabHeader({ session, onRoom }: { session?: Session; onRoom: (room: string) => void }) {
  return <header className="mast"><div className="wrap mast-inner">
    <Link to="/" className="wordmark"><span><FlaskConical size={21}/></span><b>임플란트 부품 조립대</b></Link>
    {session && <nav aria-label="실습 메뉴">
      {session.rooms.length > 1 && <label className="room-picker"><span className="sr-only">수업 선택</span><select value={session.roomId} onChange={e => onRoom(e.target.value)}>{session.rooms.map(room => <option key={room.id} value={room.id}>{room.title}</option>)}</select></label>}
      {session.demo ? <><NavLink to="/" end>학생 실습</NavLink><NavLink to="/teacher">교수자 보기</NavLink></> : <span className="account"><GraduationCap size={18}/> {session.label} · {session.role === "teacher" ? "교수자" : "학생"}</span>}
    </nav>}
  </div></header>;
}

export function StatusBadge({ state }: { state: Status }) {
  return <span className={`status ${state === "완료" ? "done" : state === "진행 중" ? "ongoing" : "neutral"}`}>{state === "완료" ? <Check size={14} aria-hidden="true"/> : <i aria-hidden="true"/>}{state}</span>;
}
export function Back({ to = "/", children = "과제 홈" }: { to?: string; children?: ReactNode }) { return <Link to={to} className="back"><ArrowLeft aria-hidden="true" size={17}/>{children}</Link>; }
export function Loading({ children = "불러오는 중…" }: { children?: ReactNode }) { return <p className="panel muted" role="status">{children}</p>; }
export function Failure({ message, retry }: { message: string; retry?: () => void }) {
  return <div className="failure"><p role="alert"><CircleAlert aria-hidden="true" size={18}/> {message}</p>{retry && <button className="btn small" onClick={retry}>다시 시도</button>}</div>;
}
export function Issues({ entries }: { entries: (Issue & { count?: number })[] }) {
  if (!entries.length) return <p className="muted">기록된 오류가 없어요.</p>;
  return <ul className="issues">{entries.map(e => <li key={`${e.type}:${e.part}`}><CircleAlert aria-hidden="true" size={18}/><span><b>{errors[e.type]}</b> {e.text}</span>{e.count !== undefined && <span className="count">{e.count}회</span>}</li>)}</ul>;
}

export function useAction() {
  const lock = useRef(false);
  const pending = useRef<(() => Promise<void>) | null>(null);
  const [busy, setBusy] = useState("");
  const [failure, setFailure] = useState<{ message: string; retry?: () => void }>();
  async function run(label: string, task: () => Promise<void>, sync?: (data: NonNullable<RequestError["current"]>) => void) {
    if (lock.current) return;
    lock.current = true;
    setFailure(undefined);
    setBusy(label);
    pending.current = task;
    try { await task(); pending.current = null; }
    catch (err) {
      const problem = err instanceof RequestError ? err : new RequestError("다시 시도해 주세요.", 0);
      if (problem.current) sync?.(problem.current);
      const canRetry = problem.status === 0 || problem.status >= 500;
      if (!canRetry) pending.current = null;
      setFailure({ message: `${label} 실패. ${problem.message}`, retry: canRetry ? () => { if (pending.current) void run(label, pending.current, sync); } : undefined });
    } finally { lock.current = false; setBusy(""); }
  }
  return { busy, failure, run, clear: () => { pending.current = null; setFailure(undefined); } };
}
