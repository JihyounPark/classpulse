import { test, expect } from "@playwright/test";
// Isolated HTTP contract fixtures used only in Playwright, never included in the app.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("started")) {
      sessionStorage.setItem("started", "1");
      localStorage.setItem(
        "sb-classpulse-test-auth-token",
        JSON.stringify({
          user: { id: "test" },
          access_token: "test",
          refresh_token: "test",
          expires_at: 4102444800,
          token_type: "bearer",
        }),
      );
    }
  });
  const rows: unknown[] = [];
  await page.route("https://classpulse-test.supabase.co/**", (route) => {
    const req = route.request();
    if (req.url().includes("/auth/")) return route.fulfill({ status: 204 });
    if (req.url().includes("/instructors"))
      return route.fulfill({ json: [{ user_id: "test" }] });
    if (req.method() === "POST") {
      const item = req.postDataJSON();
      rows.unshift(item);
      return route.fulfill({ json: item, status: 201 });
    }
    return route.fulfill({ json: rows });
  });
});
for (const width of [360, 1280])
  test("create and preview poll " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).click();
    await page.goto("./");
    await expect(page.getByText("등록된 문제가 없습니다.")).toBeVisible();
    await expect(page.getByText(/학생 화면|조교 데모/)).toHaveCount(0);
    await page.screenshot({
      path: "/tmp/list" + width + ".png",
      fullPage: true,
    });
    await click("문제 출제");
    await page.screenshot({
      path: "/tmp/new" + width + ".png",
      fullPage: true,
    });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await click("문제 등록");
    await expect(page.locator("select").first()).toBeFocused();
    await page.locator("select").first().selectOption("new");
    await page.getByLabel("교과목 (필수) 이름").fill("기초 통계");
    await page.locator("textarea").fill("다시 볼 주제는?");
    await page.getByLabel("보기 1").fill("평균");
    await page.getByLabel("보기 2").fill("분산");
    await click("보기 추가");
    await page.getByLabel("보기 3").fill("중앙값");
    await click("문제 등록");
    await expect(
      page.getByRole("heading", { name: "다시 볼 주제는?" }),
    ).toBeVisible();
    await expect(page.getByText("중앙값")).toBeVisible();
    if (width === 360) await click("문제 목록");
    await click("문제 출제");
    await page.locator("select").first().selectOption({ label: "기초 통계" });
    await page.locator("select").last().selectOption("new");
    await page.getByLabel("단원 (선택) 이름").fill("1주차");
    await page.locator("textarea").fill("연습이 더 필요합니까?");
    await page.getByLabel("보기 1").fill("예");
    await page.getByLabel("보기 2").fill("아니요");
    await click("문제 등록");
    await expect(page.getByText("문제를 저장했습니다.")).toBeVisible();
    await page.reload();
    await page.getByRole("button", { name: /1주차/ }).click();
    await expect(page.getByText("기초 통계 › 1주차")).toBeVisible();
    await click("English");
    await click("Dark mode");
    await expect(
      page.getByRole("heading", { name: "연습이 더 필요합니까?" }),
    ).toBeVisible();
    await click("Log out");
    await expect(
      page.getByText("Sign in with Google", { exact: true }),
    ).toBeVisible();
  });
test("failed insert retains draft", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "문제 출제" }).click();
  await page.locator("select").first().selectOption("new");
  await page.getByLabel("교과목 (필수) 이름").fill("test");
  await page.locator("textarea").fill("draft");
  await page.getByLabel("보기 1").fill("a");
  await page.getByLabel("보기 2").fill("b");
  await page.route("**/rest/v1/questions*", (r) =>
    r.fulfill({ status: 403, json: { message: "denied" } }),
  );
  await page.getByText("문제 등록").click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.locator("textarea")).toHaveValue("draft");
  await expect(page.getByText("문제를 저장했습니다.")).toHaveCount(0);
});
