export const uiOnAll = true;
export const pages = ["/", "/assemble/screw", "/assemble/cement", "/teacher"];
export const expectedStatuses = [];

export async function api({ call, assert }) {
  const health = await call("/api/health");
  assert(health.status === 200 && health.body.ok, "lab health");
  const anonymous = await call("/api/student/work");
  assert(anonymous.status === 401, "student records require a session");
  return 2;
}

export async function ui({ page, shot }) {
  await page.getByRole("heading", { name: "임플란트 부품 조립대" }).waitFor();
  await page.getByRole("link", { name: "조립 시작" }).first().click();
  await page.getByRole("heading", { name: "나사 유지형" }).waitFor();
  await page.getByRole("button", { name: "조립 확인" }).click();
  await page.getByText("부품 선택", { exact: true }).first().waitFor();
  await page.getByRole("button", { name: "힌트 보기" }).click();
  await page.locator(".hint").waitFor();
  await shot("lab-feedback");
}
