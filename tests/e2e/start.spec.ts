import { test, expect } from "@playwright/test";
test("no demo entry or link-based teacher access", async ({ page }) => {
  await page.goto("./#/teacher");
  await expect(page.getByLabel("비밀번호")).toBeVisible();
  await expect(page.getByText(/데모|문제 출제|482915/)).toHaveCount(0);
  await page.getByText("English").click();
  await page.getByLabel("Dark mode").click();
  await page.reload();
  await expect(page.getByText("Sign in")).toBeVisible();
  await expect(page.locator("html")).toHaveClass("dark");
});

test("password retry and instructor approval", async ({ page }) => {
  let attempts = 0;
  await page.route("https://classpulse-test.supabase.co/**", route => {
    const path = new URL(route.request().url());
    if (path.pathname === "/auth/v1/token" && path.searchParams.get("grant_type") === "password") {
      expect(route.request().postDataJSON().email).toBe("test@example.invalid");
      if (!attempts++) return route.fulfill({status:400,json:{message:"Invalid credentials"}});
      return route.fulfill({json:{access_token:"test",refresh_token:"test",expires_in:3600,user:{id:"test"}}});
    }
    return route.fulfill({json:[]});
  });
  await page.goto("./");
  await expect(page.getByLabel("이메일")).toHaveValue("");
  await expect(page.getByText(/회원가입|회원 가입|Google/)).toHaveCount(0);
  await page.getByLabel("이메일").fill("test@example.invalid");
  const password = page.getByLabel("비밀번호");
  const submit = page.getByRole("button", { name:"로그인", exact:true });
  await expect(submit).toHaveCSS("background-color", "rgb(49, 101, 196)");
  await password.fill("contract-test");
  await submit.click();
  await expect(page.getByRole("alert")).toContainText("실패");
  await expect(password).toHaveValue("");
  await expect(page.getByLabel("이메일")).toHaveValue("test@example.invalid");
  await password.fill("contract-test");
  await submit.click();
  await expect(page.getByRole("alert")).toContainText("승인된 교수자");
});
