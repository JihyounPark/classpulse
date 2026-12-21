import { test, expect } from "@playwright/test";
for (const width of [360, 1280])
  test("create and preview poll " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).click();
    await page.goto("./");
    await click("교수자 데모");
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
    await page.reload();
    await page.getByRole("button", { name: /1주차/ }).click();
    await expect(page.getByText("기초 통계 › 1주차")).toBeVisible();
    await click("English");
    await click("Dark mode");
    await expect(
      page.getByRole("heading", { name: "연습이 더 필요합니까?" }),
    ).toBeVisible();
    await click("Log out");
    await expect(page.getByText("Join class", { exact: true })).toBeVisible();
  });
test("blocked storage keeps the question draft", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error("Storage unavailable");
    };
  });
  await page.goto("./#/teacher");
  await page.getByRole("button", { name: "문제 출제" }).click();
  await expect(page.locator("select").last()).toBeDisabled();
  await page.locator("select").first().selectOption({ label: "컴퓨팅 기초" });
  await page.locator("select").last().selectOption({ label: "조건과 반복" });
  await page.locator("textarea").fill("예시 질문");
  await page.getByLabel("보기 1").fill("가");
  await page.getByLabel("보기 2").fill("나");
  await page.getByRole("button", { name: "문제 등록" }).click();
  await expect(page.getByRole("alert")).toContainText("저장하지 못했습니다");
  await expect(page.locator("textarea")).toHaveValue("예시 질문");
});
