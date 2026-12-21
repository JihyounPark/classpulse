import { test, expect } from "@playwright/test";
for (const width of [360, 1280]) {
  test("join and preferences " + width, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 800 });
    const unexpected: string[] = [];
    page.on("request", (r) => {
      if (
        !r.url().startsWith(baseURL!) ||
        r.method() !== "GET" ||
        r.url().includes("?")
      )
        unexpected.push(r.url());
    });
    await page.goto("./");
    const input = page.getByLabel("참여 코드", { exact: true });
    await expect(input).toBeVisible();
    await page.screenshot({
      path: "/tmp/start" + width + ".png",
      fullPage: true,
    });
    await input.fill("123");
    await input.press("Enter");
    await expect(page.getByRole("alert")).toContainText("올바르지");
    await input.fill("000000");
    await input.press("Enter");
    await expect(page.getByRole("alert")).toContainText("만료");
    await page.locator("summary").click();
    await expect(page.getByText(/승인된 교수자/)).toBeVisible();
    await page.getByText("English").click();
    await page.getByLabel("Dark mode").click();
    await page.reload();
    await expect(page.locator("html")).toHaveClass("dark");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await page.getByText(/Use demo code/).click();
    await page.getByRole("button", { name: "Join class" }).click();
    await expect(page).toHaveURL(/#\/join$/);
    await page.reload();
    await expect(page.getByRole("heading")).toHaveText("Student entrance");
    await page.getByText("Back to start").click();
    await expect(page.getByRole("textbox")).toBeVisible();
    expect(unexpected).toEqual([]);
  });
}
