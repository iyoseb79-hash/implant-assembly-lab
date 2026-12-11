import { CircleCheck } from "lucide-react";
import { useParams } from "react-router";
import { request, useResource } from "../lab/client";
import { ResultBreakdown, timestamp } from "../lab/Outcome";
import { kinds, names, type Workspace } from "../lab/types";
import { Back, Failure, Loading, StatusBadge } from "../lab/UI";

export default function Results() {
  const id = useParams().id ?? "";
  const r = useResource(id, () => request<Workspace>(`/student/results/${encodeURIComponent(id)}`));
  const s = r.data?.submission;
  return <div className="stack"><Back/><header><p className="success"><CircleCheck size={19} aria-hidden="true"/> 제출 결과</p><h1>{s ? "제출 완료" : "제출 결과"}</h1><p>{s ? <><time dateTime={s.at}>{timestamp(s.at)}</time> · 과제 버전 {s.version} · 읽기 전용</> : "확정한 조립 기록을 확인해요."}</p></header>
    {r.error ? <Failure message={r.error} retry={r.retry}/> : r.data && s ? kinds.map(kind => <article key={kind} className="panel stack">
      <div className="section-head"><h2>{names[kind]}</h2><StatusBadge state={s.results[kind].state}/></div>
      <ResultBreakdown model={r.data!.models[kind]} result={s.results[kind]}/>
      <section className="inset"><h3>교수자 코멘트</h3><p className={r.data!.comments[kind] ? "comment-text" : "muted"}>{r.data!.comments[kind] || "아직 공개된 코멘트가 없어요."}</p></section>
    </article>) : <Loading/>}
  </div>;
}
