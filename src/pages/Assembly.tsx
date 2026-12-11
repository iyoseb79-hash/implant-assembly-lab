import { Check, CircleCheck, FlaskConical, Lightbulb, Move, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { CompleteArt, PartArt } from "../lab/Art";
import { request, useResource } from "../lab/client";
import { kinds, names, type CompleteAsset, type Kind, type Workspace } from "../lab/types";
import { Back, Failure, Issues, Loading, StatusBadge, useAction } from "../lab/UI";

export default function Assembly() {
  const param = useParams().kind;
  const kind = kinds.find(k => k === param);
  return <><Back/>{kind ? <Loader key={kind} kind={kind}/> : <p>조립 과제를 찾을 수 없어요.</p>}</>;
}
function Loader({ kind }: { kind: Kind }) {
  const r = useResource(`assembly:${kind}`, () => request<Workspace>("/student/work"));
  return r.error ? <Failure message={r.error} retry={r.retry}/> : r.data ? <Bench kind={kind} initial={r.data}/> : <Loading/>;
}
type Edit = { type: "place"; part: string; slot: string } | { type: "remove"; slot: string } | { type: "check" | "hint" };
function Bench({ kind, initial }: { kind: Kind; initial: Workspace }) {
  const [data, setData] = useState(initial);
  const [selection, setSelection] = useState<string>();
  const [notice, setNotice] = useState("");
  const [hintOpen, setHintOpen] = useState(false);
  const [active, setActive] = useState<string>();
  const drag = useRef<string | null>(null);
  const revealCheck = useRef(false);
  const feedback = useRef<HTMLElement>(null);
  const completion = useRef<HTMLDivElement>(null);
  const slotButtons = useRef<Record<string, HTMLButtonElement | null>>({});
  const machine = useAction();
  const model = data.models[kind];
  const p = data.state[kind];
  const locked = Boolean(data.submission);
  const byId = (id?: string) => model.parts.find(part => part.id === id);
  const selected = byId(selection);
  const done = p.state === "완료";
  const blocked = locked || Boolean(machine.busy);
  const destination = model.slots.find(s => !p.placed[s.id]);
  const label = machine.busy === "조립 확인" ? "검사 중…" : machine.busy ? "저장 중…" : "조립 확인";

  useEffect(() => {
    if (!revealCheck.current || machine.busy) return;
    revealCheck.current = false;
    if (matchMedia("(max-width:767px)").matches) {
      const result = done && !machine.failure ? completion.current : feedback.current;
      result?.scrollIntoView({ block: "start" });
    }
  }, [p.checks, done, machine.busy, machine.failure]);

  function edit(change: Edit) {
    if (blocked) return;
    const payload = { ...change, id: crypto.randomUUID(), revision: data.revision };
    const operation = ({ check: "조립 확인", hint: "힌트 열기", place: "부품 배치", remove: "부품 제거" })[change.type];
    if (change.type === "check") revealCheck.current = true;
    void machine.run(operation, async () => {
      const next = await request<Workspace>(`/student/action/${kind}`, payload);
      setData(next);
      if (change.type === "place" || change.type === "remove") {
        setNotice(done ? "배치가 변경됐어요. 다시 조립 확인을 해 주세요." : change.type === "place" ? "부품을 배치했어요." : "부품을 제거했어요.");
        setSelection(undefined); setActive(undefined);
        if (change.type === "remove") slotButtons.current[change.slot]?.focus();
      } else if (change.type === "hint") {
        setHintOpen(true);
      } else {
        setNotice("");
        if (next.state[kind].state === "완료") setHintOpen(false);
      }
    }, setData);
  }

  function choosePart(part: string) {
    if (blocked) return;
    machine.clear();
    setActive(undefined); setNotice(""); setSelection(selection === part ? undefined : part);
  }
  function chooseSlot(slot: string, dragged?: string) {
    if (blocked) return;
    const part = dragged ?? selection;
    const placed = p.placed[slot];
    if (part && placed) { setActive(slot); setNotice("이 슬롯의 부품을 먼저 제거하세요."); return; }
    if (part) { edit({ type: "place", part, slot }); return; }
    setActive(active === slot ? undefined : slot);
    setNotice(placed ? "" : "배치할 부품을 먼저 선택하세요.");
  }

  return <div className="work-page stack">
    <header className="section-head"><div><p className="kicker">조립 실습 / 모형 {kind === "screw" ? "01" : "02"}</p><h1>{names[kind]}</h1><p>{locked ? "제출한 배치는 읽기 전용이에요." : "부품을 선택한 뒤 원하는 슬롯에 놓으세요."}</p></div><StatusBadge state={p.state}/></header>
    {done && <div ref={completion}><Finish kind={kind} revision={data.revision} both={kinds.every(k => data.state[k].state === "완료")}/></div>}
    <div className="bench">
      <section className="panel diagram-panel"><div className="section-head"><div><h2>2D 조립 도식</h2><p>위에서 아래로 연결 위치를 살펴보세요.</p></div><span className="micro" aria-label={`${Object.keys(p.placed).length}개 배치, 총 ${model.slots.length}개 슬롯`}>{Object.keys(p.placed).length} / {model.slots.length} 배치</span></div>
        <div className="diagram">
          {model.slots.map((s, index) => {
            const placed = p.placed[s.id], part = byId(placed?.part);
            return <div className="slot-row" key={s.id}>
              <div className="slot-marker" aria-hidden="true"><span>{String(index + 1).padStart(2, "0")}</span></div>
              <div className="slot-cell"><button type="button" ref={el => { slotButtons.current[s.id] = el; }} className={`slot ${part ? "filled" : ""} ${active === s.id ? "current" : ""}`} aria-disabled={blocked} aria-label={`${s.label}, ${part ? `${part.label} 배치됨` : "빈 슬롯"}`} onClick={() => chooseSlot(s.id)} onDragOver={e => { if (!blocked && drag.current) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; } }} onDrop={e => { e.preventDefault(); if (drag.current) chooseSlot(s.id, drag.current); }} draggable={!!part && !blocked} onDragStart={e => { if (part && !blocked) { drag.current = part.id; e.dataTransfer.setData("text/plain", part.id); e.dataTransfer.effectAllowed = "move"; } }} onDragEnd={() => { drag.current = null; }}>
                {part ? <PartArt shape={part.shape}/> : <span className="empty-mark" aria-hidden="true">+</span>}<span><b>{s.label}</b><small>{part?.label ?? "빈 슬롯"}</small></span>
              </button>
              {part && !locked && <div className="slot-tools"><button type="button" className="text-button" aria-label={`${part.label} 이동`} aria-disabled={blocked} onClick={() => { if (!blocked) { machine.clear(); setSelection(part.id); setActive(undefined); setNotice("이동할 빈 슬롯을 선택하세요. 취소하면 원래 배치를 유지해요."); destination && slotButtons.current[destination.id]?.focus(); } }}>이동</button><button type="button" className="text-button" aria-label={`${part.label} 부품 제거`} aria-disabled={blocked} onClick={() => edit({ type: "remove", slot: s.id })}>부품 제거</button></div>}
              {active === s.id && notice && <p className="slot-note" role="status">{notice}</p>}
              </div>
            </div>;
          })}
        </div>
      </section>

      <section className="panel tray"><div className="section-head"><div><h2>부품 트레이</h2><p>필요한 부품을 골라 도식에 배치하세요.</p></div><FlaskConical size={22} aria-hidden="true"/></div>
        <div className="selection"><p role="status">{selected ? <><b>선택한 부품: {selected.label}</b><br/>슬롯을 선택하세요.</> : locked ? "제출한 부품을 확인해 보세요." : "선택한 부품이 없어요."}</p>{selected && <button className="text-button" onClick={() => { setSelection(undefined); setNotice("선택을 취소했어요."); }} aria-disabled={blocked}><X size={16} aria-hidden="true"/>선택 취소</button>}</div>
        <div className="parts">{model.parts.map(part => {
          const placed = Object.values(p.placed).some(item => item.part === part.id);
          return <button type="button" className="part" aria-pressed={part.id === selection} aria-disabled={blocked} key={part.id} onClick={() => choosePart(part.id)} draggable={!blocked} onDragStart={event => { if (!blocked) { drag.current = part.id; event.dataTransfer.setData("text/plain", part.id); event.dataTransfer.effectAllowed = "move"; } }} onDragEnd={() => { drag.current = null; }}><PartArt shape={part.shape}/><b>{part.label}</b><small>{part.id === selection ? <><Check size={14} aria-hidden="true"/>선택됨</> : placed ? "배치됨" : "미배치"}</small></button>;
        })}</div>
        {selected && destination && <button className="text-button" onClick={() => slotButtons.current[destination.id]?.focus()}><Move size={16} aria-hidden="true"/>빈 슬롯으로 이동</button>}
      </section>
    </div>

    <section ref={feedback} className="panel stack feedback" aria-labelledby="feedback-title">
      <h2 id="feedback-title">검사 결과</h2>
      <div aria-live="polite" aria-atomic="true">{done ? <p className="success"><CircleCheck size={19} aria-hidden="true"/> 조립을 완료했어요.</p> : p.last.length ? <><p className="muted">아래 내용을 살펴보고, 다른 부품은 그대로 둔 채 수정해 보세요.</p><Issues entries={p.last}/></> : <p className="muted">{p.checks ? "다시 조립 확인을 눌러 수정한 배치를 검사하세요." : "조립 확인을 눌러야 검사 결과를 볼 수 있어요."}</p>}</div>
      {notice && !active && <p className="interaction-note" role="status">{notice}</p>}
      {machine.failure && <Failure {...machine.failure}/>}
      {!locked && !done && <div className="hint-row"><button className="btn" disabled={!p.hadError} aria-disabled={blocked} aria-describedby="hint-help" aria-expanded={hintOpen} onClick={() => { if (!blocked) { if (hintOpen) setHintOpen(false); else edit({ type: "hint" }); } }}><Lightbulb size={18} aria-hidden="true"/>{hintOpen ? "힌트 닫기" : "힌트 보기"}</button><p id="hint-help" className="muted">{p.hadError ? "필요할 때만 단서를 열어 보세요." : "첫 오답 피드백을 받은 뒤 힌트를 열 수 있어요."}</p></div>}
      {hintOpen && !done && p.hint && <p className="hint" role="status">{p.hint}</p>}
    </section>
    {!locked && <div className="checkbar"><div><p className="muted">{done ? "배치를 바꾸면 다시 검사해야 해요." : "현재 배치를 검사해요."}</p><button className="btn primary" aria-disabled={blocked || done} onClick={() => { if (!done) edit({ type: "check" }); }}><Check size={19} aria-hidden="true"/>{label}</button></div></div>}
  </div>;
}

function Finish({ kind, revision, both }: { kind: Kind; revision: number; both: boolean }) {
  const r = useResource(`${kind}:asset:${revision}`, () => request<CompleteAsset>(`/student/asset/${kind}`));
  return <section className="panel completion"><div><p className="success"><CircleCheck size={19} aria-hidden="true"/> 조립 완료</p><h2>{names[kind]} 완성 외형</h2><p>검사에 통과한 모형이에요.</p><Link className="btn" to={both ? "/compare" : `/assemble/${kind === "screw" ? "cement" : "screw"}`}>{both ? "완성 비교" : "다른 유지형 조립"}</Link></div>{r.error ? <Failure message={r.error} retry={r.retry}/> : r.data ? <CompleteArt asset={r.data} section={false}/> : <Loading/>}</section>;
}
