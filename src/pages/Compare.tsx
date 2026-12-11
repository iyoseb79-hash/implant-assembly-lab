import { useState } from "react";
import { ScanLine } from "lucide-react";
import { CompleteArt } from "../lab/Art";
import { request, useResource } from "../lab/client";
import { kinds, names, type CompleteAsset, type Workspace } from "../lab/types";
import { Back, Failure, Loading } from "../lab/UI";

export default function Compare() {
  const [section, setSection] = useState(false);
  const r = useResource("compare", () => request<Workspace>("/student/work"));
  const ready = !!r.data && kinds.every(k => r.data!.state[k].state === "완료");
  return <div className="stack"><Back/><header><p className="kicker">모형 비교</p><h1>완성 비교</h1><p>치관을 고정하는 부품과 그 연결 상대를 비교해 보세요.</p></header>
    {r.error ? <Failure message={r.error} retry={r.retry}/> : !r.data ? <Loading/> : !ready ? <p className="panel">두 과제의 조립 확인을 모두 통과하면 완성 모형을 비교할 수 있어요.</p> : <>
      <div className="segments" role="group" aria-label="모형 보기 방식"><button aria-pressed={!section} onClick={() => setSection(false)}>외형</button><button aria-pressed={section} onClick={() => setSection(true)}><ScanLine size={18} aria-hidden="true"/>단면</button></div>
      <Comparison section={section}/>
    </>}
  </div>;
}
function Comparison({ section }: { section: boolean }) {
  const r = useResource("compare-assets", () => Promise.all(kinds.map(k => request<CompleteAsset>(`/student/asset/${k}`))));
  return r.error ? <Failure message={r.error} retry={r.retry}/> : !r.data ? <Loading/> : <div className="comparison">{r.data.map(asset => <article className="panel stack" key={asset.kind}><h2>{names[asset.kind]}</h2><CompleteArt asset={asset} section={section}/>{section ? <p className="compare-caption">{asset.explanation}</p> : <p className="muted">단면 보기에서 치관을 유지하는 부위를 확인할 수 있어요.</p>}</article>)}</div>;
}
