import { Issues } from "./UI";
import type { Model, Outcome } from "./types";

export function ResultBreakdown({ model, result }: { model: Model; result: Outcome }) {
  return <div className="result-grid">
    <section className="inset"><h3>최종 배치</h3><dl className="placements">{model.slots.map(s => <div key={s.id}><dt>{s.label}</dt><dd>{model.parts.find(p => p.id === result.placed[s.id])?.label ?? "비어 있음"}</dd></div>)}</dl></section>
    <section className="inset"><h3>오류 요약</h3><Issues entries={result.totals}/><div className="metrics"><span>재시도 <b>{result.retries}회</b></span><span>힌트 <b>{result.hintUsed ? "사용함" : "사용하지 않음"}</b></span></div></section>
  </div>;
}

export const timestamp = (at: string) => new Intl.DateTimeFormat("ko-KR", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Seoul" }).format(new Date(at));
