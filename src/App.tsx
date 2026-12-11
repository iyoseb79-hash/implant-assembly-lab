import { Navigate, Outlet, ScrollRestoration, useLocation, useOutletContext } from "react-router";
import { openSession, switchRoom, useResource } from "./lab/client";
import { Failure, LabHeader, Loading } from "./lab/UI";
import type { Session } from "./lab/types";

export const useLab = () => useOutletContext<Session>();

export default function App() {
  const { pathname } = useLocation();
  const teacher = pathname.startsWith("/teacher");
  const view = teacher ? "teacher" : "student";
  const { data: session, error, retry } = useResource(view, () => openSession(view));
  return <div className="lab">
    <a className="skip" href="#main">본문으로 건너뛰기</a>
    <LabHeader session={session} onRoom={switchRoom}/>
    <main id="main" className="wrap main" tabIndex={-1}>
      {error ? <section className="panel"><h1>수업을 열 수 없어요</h1><Failure message={error} retry={retry}/></section>
        : !session ? <Loading/> : session.role !== view ? <Navigate to={session.role === "teacher" ? "/teacher" : "/"} replace/> : <Outlet context={session}/>}
    </main>
    <footer className="wrap footer"><span>치과임플란트기공학 · 가상실습</span><span>교육용 예시 모형 · 실제 제품/환자 자료 아님</span></footer>
    <ScrollRestoration />
  </div>;
}
