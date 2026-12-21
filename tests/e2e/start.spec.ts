import { test, expect } from "@playwright/test";
test("no demo entry or link-based teacher access", async ({ page }) => {
  await page.goto("./#/teacher");
  await expect(page.getByText("Google로 로그인")).toBeVisible();
  await expect(page.getByText(/데모|문제 출제|482915/)).toHaveCount(0);
  await page.getByText("English").click();
  await page.getByLabel("Dark mode").click();
  await page.reload();
  await expect(page.getByText("Sign in with Google")).toBeVisible();
  await expect(page.locator("html")).toHaveClass("dark");
});
