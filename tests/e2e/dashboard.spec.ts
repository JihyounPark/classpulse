import { test, expect } from "@playwright/test";
for (const width of [360, 1280])
  test("role and class demo " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).click();
    await page.goto("./");
    await click("교수자 데모");
    await expect(page.getByText("데이터 읽기")).toBeVisible();
    await page.screenshot({
      path: "/tmp/dashboard" + width + ".png",
      fullPage: true,
    });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await click("조교 데모");
    await expect(page.getByText("데이터 읽기")).toHaveCount(0);
    await click("B분반");
    await click("상세 설정");
    await page.getByLabel("문제별 제한 시간").selectOption("30");
    await click("대기실 열기");
    await expect(page.getByText("482915")).toBeVisible();
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await click("첫 문제 열기");
    await click("정지");
    await click("+30초");
    await expect(page.getByText("1:00", { exact: true })).toBeVisible();
    await click("마감");
    await click("재응답");
    await page.clock.fastForward(1000);
    await expect(page.getByText(/2회차/)).toBeVisible();
    await click("수업 종료");
    await click("종료 확인");
    await click("공통 문제은행");
    await page.getByText("즉석 출제").first().click();
    await click("저장 실패 예시");
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page.getByRole("textbox")).not.toHaveValue("");
    await click("대시보드로");
    await click("교수자 데모");
    await page.getByRole("button", { name: "A분반" }).last().click();
    await expect(page.getByText("표시할 퀴즈가 없습니다.")).toBeVisible();
    await click("English");
    await click("Dark mode");
    await expect(page.getByText("No quizzes yet")).toBeVisible();
    await page.getByText("Student view").click();
    await expect(page.getByText("Join class", { exact: true })).toBeVisible();
  });
