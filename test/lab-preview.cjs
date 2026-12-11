const assert = require('node:assert/strict');
const { chromium, devices } = require('/usr/local/lib/node_modules/playwright');
const root = process.env.LAB_URL || 'http://localhost:5173';
const slots = { top: '교합부', center: '중심 연결부', base: '골 내 기저부', seal: '치관 안쪽 경계', support: '치관 하부 지지부' };
const pieces = { crown: '치관', implant: '고정체', screw: '보철 고정 나사', abutment: '지대주', abutmentScrew: '지대주 고정 나사', cement: '시멘트층', cap: '치유 지대주' };
const visible = (p, text) => p.getByText(text, { exact: true }).first().waitFor();
const button = (p, name) => p.getByRole('button', { name, exact: true });
const placedSlot = (p, slot, id) => button(p, `${slots[slot]}, ${pieces[id]} 배치됨`);
const partCard = (p, part) => p.locator('.part').filter({ has: p.getByText(pieces[part], { exact: true }) });
const check = p => button(p, '조립 확인');
const back = p => p.getByRole('link', { name: '과제 홈', exact: true });
const range = p => p.evaluate(() => ({ width: document.documentElement.scrollWidth, inner: window.innerWidth }));

async function key(p, l) {
  await l.waitFor();
  for (let n = 0; n < 99; n++) {
    if (await l.evaluate(el => el === document.activeElement)) { await p.keyboard.press(n % 2 && await l.evaluate(el => el.tagName === 'BUTTON') ? 'Space' : 'Enter'); return; }
    await p.keyboard.press('Tab');
  }
  throw new Error(`Keyboard destination unreachable: ${await l.textContent()}`);
}
const touch = (_, l) => l.tap();
async function put(p, using, part, slot) {
  await using(p, partCard(p, part));
  await using(p, button(p, `${slots[slot]}, 빈 슬롯`));
  await placedSlot(p, slot, part).waitFor();
}
async function assembled(p, name) { await p.getByRole('heading', { name: `${name} 완성 외형` }).waitFor(); }
async function compare(p, using, already = false) {
  if (!already) await using(p, p.getByRole('link', { name: '완성 비교', exact: true }));
  await p.getByRole('heading', { name: '완성 비교' }).waitFor();
  await using(p, button(p, '단면'));
  await visible(p, '치관과 지대주 사이의 시멘트층');
  await p.getByText(/내부 나사는 지대주를 고정체에 고정하며/).waitFor();
  const sizes = await p.locator('.specimen svg').evaluateAll(nodes => nodes.map(n => Math.round(n.getBoundingClientRect().width)));
  assert.equal(sizes.length, 2); assert.equal(sizes[0], sizes[1]);
  const dimensions = await range(p); assert.equal(dimensions.width, dimensions.inner);
}
async function desktop(p) {
  await p.goto(root);
  await key(p, p.getByRole('link', { name: '조립 시작' }).first());
  assert(await button(p, '힌트 보기').isDisabled());
  await put(p, key, 'screw', 'center');
  await put(p, key, 'implant', 'base');
  await put(p, key, 'crown', 'top');
  // Connection lost after the server committed: retry the same request without re-counting.
  const screwApi = '**/api/student/action/screw';
  await p.route(screwApi, async route => {
    const response = await route.fetch(); assert.equal(response.status(), 200);
    await route.abort();
  }, { times: 1 });
  await key(p, check(p));
  await p.getByRole('alert').filter({ hasText: '조립 확인 실패' }).waitFor();
  await placedSlot(p, 'base', 'implant').waitFor();
  await key(p, button(p, '다시 시도'));
  await visible(p, '조립 순서');
  assert.equal(await p.locator('.issues li').count(), 1);
  assert.equal(await p.locator('.hint').count(), 0);
  await key(p, button(p, '힌트 보기'));
  await p.locator('.hint').waitFor();
  await key(p, button(p, '보철 고정 나사 부품 제거'));
  await button(p, `${slots.center}, 빈 슬롯`).waitFor();
  await put(p, key, 'screw', 'center');
  await key(p, check(p));
  await assembled(p, '나사 유지형');
  await key(p, back(p));
  assert(await button(p, '제출').isDisabled());
  await key(p, p.getByRole('link', { name: '조립 시작' }));

  await partCard(p, 'cap').dragTo(button(p, `${slots.top}, 빈 슬롯`));
  await placedSlot(p, 'top', 'cap').waitFor();
  await put(p, key, 'crown', 'support');
  await key(p, partCard(p, 'abutment'));
  await key(p, placedSlot(p, 'support', 'crown'));
  await visible(p, '이 슬롯의 부품을 먼저 제거하세요.');
  await key(p, button(p, '선택 취소'));
  await key(p, check(p));
  await visible(p, '부품 선택'); await visible(p, '연결 위치');
  assert.equal(await p.locator('.issues li').filter({ hasText: '치관’이 빠져' }).count(), 0);
  await key(p, button(p, '치관 이동'));
  await key(p, button(p, '선택 취소'));
  await placedSlot(p, 'support', 'crown').waitFor();
  await button(p, '치관 부품 제거').waitFor();
  await key(p, button(p, '치관 부품 제거'));
  await button(p, `${slots.support}, 빈 슬롯`).waitFor();
  await key(p, button(p, '치유 지대주 부품 제거'));
  await button(p, `${slots.top}, 빈 슬롯`).waitFor();
  await put(p, key, 'cement', 'seal');
  await put(p, key, 'implant', 'base');
  await p.reload();
  await placedSlot(p, 'seal', 'cement').waitFor();
  await put(p, key, 'abutment', 'center');
  await key(p, button(p, '지대주 이동'));
  await key(p, button(p, `${slots.support}, 빈 슬롯`));
  await placedSlot(p, 'support', 'abutment').waitFor();
  await put(p, key, 'abutmentScrew', 'center');
  await put(p, key, 'crown', 'top');
  await key(p, check(p)); await assembled(p, '시멘트 유지형');
  await key(p, button(p, '치관 부품 제거'));
  await visible(p, '배치가 변경됐어요. 다시 조립 확인을 해 주세요.');
  await key(p, back(p)); assert(await button(p, '제출').isDisabled());
  await key(p, p.getByRole('link', { name: '이어서 조립' }));
  await put(p, key, 'crown', 'top');
  await key(p, check(p)); await assembled(p, '시멘트 유지형');
  await compare(p, key);
  await key(p, back(p));
  await p.route('**/api/student/submit', route => route.abort(), { times: 1 });
  await key(p, button(p, '제출'));
  await p.getByRole('alert').filter({ hasText: '제출 실패' }).waitFor();
  assert(!p.url().includes('/results/'));
  await key(p, button(p, '다시 시도'));
  await p.getByRole('heading', { name: '제출 완료' }).waitFor();
  const path = new URL(p.url()).pathname;
  const id = path.split('/').at(-1);
  const auth = await p.evaluate(() => localStorage.getItem('implant-lab-preview-v1'));
  const api = (path, method = 'GET', body) => p.request.fetch(`${root}/api${path}`, { method, data: body, headers: { 'x-lab-preview': auth } });
  const dup = await Promise.all([api('/student/submit', 'POST', {}), api('/student/submit', 'POST', {})]);
  for (const res of dup) assert.equal((await res.json()).submission.id, id);
  const result = await (await api(path.replace('/results', '/student/results'))).json();
  assert.equal(result.submission.results.screw.retries, 1);
  assert.equal(result.submission.results.screw.hintUsed, true);
  assert.equal(result.submission.results.screw.totals[0].count, 1);
  assert.equal(result.submission.results.screw.placed.center, 'screw');
  assert.equal((await api('/student/action/screw', 'POST', { id: crypto.randomUUID(), revision: result.revision, type: 'remove', slot: 'center' })).status(), 409);
  await key(p, p.getByRole('link', { name: '교수자 보기' }));
  await key(p, p.getByRole('link', { name: '가상 학생 결과 보기' }));
  const input = p.getByLabel('나사 유지형 코멘트');
  await input.fill('나사 유지형 코멘트 예시');
  await p.route(`**/api/teacher/results/${id}/screw`, route => route.abort(), { times: 1 });
  await key(p, button(p, '초안 저장'));
  await p.getByRole('alert').filter({ hasText: '초안 저장 실패' }).waitFor();
  assert.equal(await input.inputValue(), '나사 유지형 코멘트 예시');
  await key(p, button(p, '다시 시도'));
  await visible(p, '미공개 초안');
  let student = await (await api(`/student/results/${id}`)).json();
  assert.deepEqual(student.comments, {}); assert(!JSON.stringify(student).includes('코멘트 예시'));
  await key(p, button(p, '학생에게 공개'));
  await visible(p, '공개됨');
  await input.fill('비공개 수정본');
  // Resizing and switching tabs preserves edits.
  await p.setViewportSize({ width: 390, height: 844 });
  assert.equal(await input.inputValue(), '비공개 수정본');
  await p.getByRole('tab', { name: '나사 유지형' }).focus(); await p.keyboard.press('ArrowRight');
  await p.getByLabel('시멘트 유지형 코멘트').fill('시멘트 유지형 피드백');
  await key(p, button(p, '학생에게 공개'));
  await visible(p, '공개됨');
  await p.getByRole('tab', { name: '시멘트 유지형' }).focus(); await p.keyboard.press('ArrowLeft');
  assert.equal(await input.inputValue(), '비공개 수정본');
  await key(p, button(p, '초안 저장'));
  await visible(p, '공개됨 · 미공개 수정본 있음');
  await p.goto(`${root}${path}`);
  await visible(p, '나사 유지형 코멘트 예시');
  await visible(p, '시멘트 유지형 피드백');
  assert.equal(await p.getByText('비공개 수정본').count(), 0);
  console.log('Desktop: keyboard, drag, three error categories, recovery, deduplication, result and feedback PASS');
  return id;
}

async function mobile(p, another) {
  await p.goto(root); await p.getByRole('link', { name: '조립 시작' }).last().tap();
  const t = (part, slot) => put(p, touch, part, slot);
  await check(p).tap();
  await visible(p, '부품 선택');
  await button(p, '힌트 보기').tap();
  await p.locator('.hint').waitFor();
  await p.addStyleTag({ content: 'html{font-size:200%}' });
  let size = await range(p); assert.equal(size.width, size.inner);
  assert(await check(p).isVisible());
  await p.addStyleTag({ content: 'html{font-size:100%}' });
  await t('abutment', 'support'); await t('implant', 'base');
  await t('abutmentScrew', 'center'); await t('cement', 'seal'); await t('crown', 'top');
  await check(p).tap(); await assembled(p, '시멘트 유지형');
  await p.getByRole('link', { name: '다른 유지형 조립' }).tap();
  await t('crown', 'top'); await t('implant', 'base'); await t('screw', 'center');
  await check(p).tap(); await assembled(p, '나사 유지형');
  await compare(p, touch);
  await back(p).tap(); await button(p, '제출').tap();
  await p.getByRole('heading', { name: '제출 완료' }).waitFor();
  const auth = await p.evaluate(() => localStorage.getItem('implant-lab-preview-v1'));
  const headers = { 'x-lab-preview': auth };
  assert.equal((await p.request.get(`${root}/api/student/results/${another}`, { headers })).status(), 404);
  assert.equal((await p.request.get(`${root}/api/teacher/results/${another}`, { headers })).status(), 404);
  console.log('Mobile: both models via touch and alternate valid sequences, comparison, submission and cross-class denial PASS');
}

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  try {
    const desktopPage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    desktopPage.setDefaultTimeout(6500);
    const id = await desktop(desktopPage);
    const mobilePage = await browser.newPage({ ...devices['iPhone 13'] });
    mobilePage.setDefaultTimeout(6500);
    await mobile(mobilePage, id);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
