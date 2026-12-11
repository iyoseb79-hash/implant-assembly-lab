import { ArrowRight, ClipboardCheck, Layers3, LockKeyhole, Move, ScanLine } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useLab } from "../App";
import { HeroArt, PartArt } from "../lab/Art";
import { request, useResource } from "../lab/client";
import { kinds, names, type Workspace } from "../lab/types";
import { Failure, Loading, StatusBadge, useAction } from "../lab/UI";

export default function Home() {
  const session = useLab();
  const resource = useResource("home", () => request<Workspace>("/student/work"));
  return <>
    <section className="hero">
      <div className="hero-copy"><p className="hero-eyebrow"><span/> {session.room} <span className="hero-divider"/> 가상실습</p>
        <h1>임플란트<br className="hero-break"/> 부품 조립대</h1>
        <p>두 가지 임플란트 유지형을 직접 조립하고,<br className="hero-break"/> 치관이 어떻게 고정되는지 비교해 보세요.</p>
      </div><HeroArt/>
    </section>
    {session.demo && <p className="demo-note"><span>미리보기</span> 가상 학생 기록을 저장해요. 교수자 보기에서 피드백도 시험할 수 있어요.</p>}
    {resource.error ? <Failure message={resource.error} retry={resource.retry}/> : resource.data ? <Assignments initial={resource.data}/> : <Loading/>}
  </>;
}

function Assignments({ initial }: { initial: Workspace }) {
  const [data, setData] = useState(initial);
  const nav = useNavigate();
  const action = useAction();
  const complete = kinds.filter(k => data.state[k].state === "완료").length;
  const ready = complete === kinds.length;
  const submit = () => action.run("제출", async () => {
    const next = await request<Workspace>("/student/submit", {});
    setData(next);
    if (next.submission) void nav(`/results/${next.submission.id}`);
  }, setData);
  return <>
    <section className="stack">
      <div className="section-head"><div><h2>조립 과제</h2><p>원하는 유지형부터 시작할 수 있어요.</p></div><div className="progress-label" aria-label={`${complete}개 완료, 총 2개`}><span className="pips" aria-hidden="true"><i data-on={complete > 0}/><i data-on={complete > 1}/></span><b>{complete} / 2</b> 완료</div></div>
      <div className="cards">{kinds.map((kind, i) => {
        const p = data.state[kind];
        return <article className="task-card" key={kind}>
          <div className={`task-art ${kind}`}><span className="task-index">모형 0{i + 1}</span><PartArt shape={kind === "screw" ? "screw" : "abutment"}/><span className="cross" aria-hidden="true">+</span></div>
          <div className="task-copy"><div className="section-head"><h3>{names[kind]}</h3><StatusBadge state={p.state}/></div>
            <p>{kind === "screw" ? "보철 고정 나사가 연결되는 구조를 조립해요." : "치관과 지대주가 만나는 구조를 조립해요."}</p>
            <Link to={data.submission ? `/results/${data.submission.id}` : `/assemble/${kind}`} className="task-link">{data.submission ? "제출 결과 보기" : p.state === "미시작" ? "조립 시작" : p.state === "완료" ? "조립 결과 보기" : "이어서 조립"}<ArrowRight aria-hidden="true" size={17}/></Link>
          </div>
        </article>;
      })}</div>
    </section>
    <section className="panel next-panel">
      <div className="section-head"><div className="flow-title"><span className="square"><Layers3 size={23}/></span><div><h2>완성 비교와 제출</h2><p id="submit-help">{data.submission ? "제출했어요. 확정된 기록은 수정할 수 없어요." : ready ? "두 과제를 완료했어요. 비교는 선택이고, 제출하면 기록이 확정돼요." : "두 과제의 조립 확인을 모두 통과하면 비교하고 제출할 수 있어요."}</p></div></div></div>
      {action.failure && <Failure {...action.failure}/>}
      <div className="actions">
        {ready ? <Link className="btn" to="/compare"><ScanLine size={18} aria-hidden="true"/>완성 비교</Link> : <button className="btn" disabled aria-describedby="submit-help"><LockKeyhole size={16} aria-hidden="true"/>완성 비교</button>}
        {data.submission ? <Link className="btn primary" to={`/results/${data.submission.id}`}>제출 결과</Link> : <button className="btn primary" disabled={!ready} aria-disabled={!!action.busy} onClick={submit} aria-describedby="submit-help"><ClipboardCheck size={18} aria-hidden="true"/>{action.busy ? "제출 중…" : "제출"}</button>}
      </div>
    </section>
    <p className="helper"><Move size={17} aria-hidden="true"/> 부품을 선택한 다음 슬롯을 선택하세요. 마우스로 끌어다 놓을 수도 있어요.</p>
  </>;
}
