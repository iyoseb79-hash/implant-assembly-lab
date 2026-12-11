import { kinds, type CompleteAsset, type Model, type Kind, type Part, type Progress, type Issue, type State, type Outcome } from "../src/lab/types";

export const version = "1.0";
const parts: Record<string, Part> = {
  crown: { id: "crown", label: "치관", shape: "crown" },
  screw: { id: "screw", label: "보철 고정 나사", shape: "screw" },
  implant: { id: "implant", label: "고정체", shape: "implant" },
  abutment: { id: "abutment", label: "지대주", shape: "abutment" },
  abutmentScrew: { id: "abutmentScrew", label: "지대주 고정 나사", shape: "screw" },
  cement: { id: "cement", label: "시멘트층", shape: "cement" },
  cap: { id: "cap", label: "치유 지대주", shape: "cap" },
};
type Rules = { model: Model; solution: Record<string, string>; before: [string, string][]; hints: Record<Issue["type"], string>; asset: CompleteAsset };
const versions: Record<string, Record<Kind, Rules>> = { [version]: {
  screw: {
    model: { version, kind: "screw", parts: [parts.screw, parts.cap, parts.crown, parts.implant], slots: [{ id: "top", label: "교합부" }, { id: "center", label: "중심 연결부" }, { id: "base", label: "골 내 기저부" }] },
    solution: { top: "crown", center: "screw", base: "implant" },
    before: [["implant", "screw"], ["crown", "screw"]],
    hints: { part: "최종 보철 조립에 필요한 부품과 치유 중에 사용하는 부품의 역할을 구분해 보세요.", position: "고정체는 골에서 지지하고, 보철 고정 나사는 치관의 접근 통로를 지나 연결돼요.", order: "나사를 조이려면 지지하는 고정체와 고정할 치관이 먼저 준비되어야 해요." },
    asset: { version, kind: "screw", layers: ["crown", "screw", "implant"], label: "보철 고정 나사", explanation: "보철 고정 나사가 치관의 접근 통로를 지나 고정체에 체결되어 치관을 고정해요." },
  },
  cement: {
    model: { version, kind: "cement", parts: [parts.crown, parts.abutmentScrew, parts.cap, parts.implant, parts.cement, parts.abutment], slots: [{ id: "top", label: "교합부" }, { id: "seal", label: "치관 안쪽 경계" }, { id: "support", label: "치관 하부 지지부" }, { id: "center", label: "중심 연결부" }, { id: "base", label: "골 내 기저부" }] },
    solution: { top: "crown", seal: "cement", support: "abutment", center: "abutmentScrew", base: "implant" },
    before: [["implant", "abutmentScrew"], ["abutment", "abutmentScrew"], ["abutmentScrew", "crown"], ["cement", "crown"]],
    hints: { part: "시멘트 유지형에도 지대주를 고정하는 나사가 필요할 수 있어요. 치유용 부품은 최종 보철에 남지 않아요.", position: "시멘트는 치관과 지대주 사이에, 지대주 고정 나사는 지대주 안쪽에 위치해요.", order: "지대주가 고정되어 있고 시멘트가 준비된 뒤에 치관을 장착해요." },
    asset: { version, kind: "cement", layers: ["crown", "cement", "abutment", "screw", "implant"], label: "치관과 지대주 사이의 시멘트층", explanation: "시멘트층이 치관을 지대주에 고정해요. 내부 나사는 지대주를 고정체에 고정하며 치관을 직접 고정하지 않아요." },
  },
} };

export const rules = (v: string, kind: Kind) => versions[v]?.[kind];
export const models = (v: string) => Object.fromEntries(kinds.map(k => [k, rules(v, k).model])) as Record<Kind, Model>;
export const empty = (): Progress => ({ state: "미시작", placed: {}, serial: 0, checks: 0, totals: [], last: [], hadError: false, hintUsed: false });
export const initial = (): State => ({ screw: empty(), cement: empty() });

export function assess(r: Rules, p: Progress): Issue[] {
  const byPart = new Map(Object.entries(p.placed).map(([slot, item]) => [item.part, { ...item, slot }]));
  const issues = new Map<string, Issue>();
  const label = (id: string) => r.model.parts.find(part => part.id === id)?.label ?? id;
  const add = (type: Issue["type"], part: string, text: string) => { if (!issues.has(`${type}:${part}`)) issues.set(`${type}:${part}`, { type, part, text }); };
  for (const [slot, part] of Object.entries(r.solution)) {
    const got = byPart.get(part);
    if (!got) add("part", part, `필수 부품 ‘${label(part)}’이 빠져 있어요.`);
    else if (got.slot !== slot) add("position", part, `‘${label(part)}’의 연결 위치를 다시 살펴보세요.`);
  }
  for (const part of byPart.keys()) if (!Object.values(r.solution).includes(part)) add("part", part, `‘${label(part)}’은 이 모형에 사용하는 부품이 아니에요.`);
  for (const [a, b] of r.before) {
    const first = byPart.get(a), second = byPart.get(b);
    if (first && second && r.solution[first.slot] === a && r.solution[second.slot] === b && first.order >= second.order) add("order", b, `‘${label(b)}’의 배치 시점을 다시 살펴보세요.`);
  }
  return [...issues.values()];
}

export function snapshot(state: State): Record<Kind, Outcome> {
  return Object.fromEntries(kinds.map(kind => {
    const p = state[kind];
    return [kind, { state: p.state, placed: Object.fromEntries(Object.entries(p.placed).map(([slot, item]) => [slot, item.part])), totals: p.totals, retries: Math.max(0, p.checks - 1), hintUsed: p.hintUsed }];
  })) as Record<Kind, Outcome>;
}
