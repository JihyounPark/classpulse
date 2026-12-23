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
  await expect(page.getByRole("link", { name: "Go to student voting" })).toBeVisible();
});

test("students can leave instructor sign-in without credentials on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("./?source=test#/teacher");
  const link = page.getByRole("link", { name: "학생 투표 화면으로 이동" });
  await expect(link).toBeInViewport({ ratio: 1 });
  await link.click();
  await expect(page).toHaveURL(new URL("./student.html", page.url()).href);
  await expect(page.getByLabel(/참여코드|Participation code/)).toBeVisible();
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

test("student entry and vote never inherit an instructor token on the same origin", async ({ page }) => {
  const room = "12345678-abcd-1234-abcd-123456789abc";
  const teacherToken = "teacher-session-only-test";
  const teacherStorage = "sb-classpulse-test-auth-token";
  await page.addInitScript(({ teacherStorage, teacherToken }) => {
    if (!localStorage.getItem(teacherStorage)) {
      localStorage.setItem(teacherStorage, JSON.stringify({
        access_token: teacherToken,
        refresh_token: "teacher-test-refresh",
        expires_at: 4102444800,
        token_type: "bearer",
        user: { id: "teacher-test-user" },
      }));
    }
  }, { teacherStorage, teacherToken });
  const calls: string[] = [];
  const credentials: string[] = [];
  await page.route("https://classpulse-test.supabase.co/**", route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    calls.push(path);
    credentials.push(request.headers()["authorization"] ?? "");
    if (path.endsWith("/join_room")) return route.fulfill({json: room});
    if (path.endsWith("/room_ballot")) {
      const selection = request.postDataJSON()?.selection;
      return route.fulfill({json: {
        remaining: 60, prompt: "Isolation fixture", options: ["alpha", "beta"],
        changes: true, mine: typeof selection === "number" ? selection : null,
        round: room,
      }});
    }
    return route.fulfill({status: 403, json: {message: "Unexpected API"}});
  });
  await page.goto("./student.html");
  await page.getByLabel(/참여코드|Participation code/).fill("ABCDE12345");
  await page.getByRole("button", {name: /참여하기|Join/}).click();
  await expect(page.getByText("Isolation fixture")).toBeVisible();
  await page.getByRole("button", {name: /alpha/}).click();
  await expect(page.getByRole("status")).toContainText(/1번 응답 완료|Option 1 submitted/);
  expect(calls).toContain("/rest/v1/rpc/join_room");
  expect(calls).toContain("/rest/v1/rpc/room_ballot");
  expect(calls.every(path => path === "/rest/v1/rpc/join_room" || path === "/rest/v1/rpc/room_ballot")).toBe(true);
  expect(credentials.every(value => value === "" || value === "Bearer sb_publishable_test_only")).toBe(true);
  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? "{}"), teacherStorage);
  expect(saved.access_token).toBe(teacherToken);
});
