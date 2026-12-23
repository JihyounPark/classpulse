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
  const groups: { id: string }[] = [];
  const rows: { id: string }[] = [];
  await page.route("https://classpulse-test.supabase.co/**", (route) => {
    const req = route.request();
    if (req.url().includes("/question_groups")) {
      if (req.method() === "POST") {
        const group = req.postDataJSON();
        groups.push(group);
        return route.fulfill({ json: group });
      }
      if (req.method() === "PATCH") {
        Object.assign(groups[0], req.postDataJSON());
        return route.fulfill({ json: groups[0] });
      }
      return route.fulfill({ json: groups });
    }
    if (req.url().includes("/rpc/manage"))
      return route.fulfill({ json: { idle: true } });
    if (req.url().includes("/auth/")) return route.fulfill({ status: 204 });
    if (req.url().includes("/instructors"))
      return route.fulfill({ json: [{ user_id: "test" }] });
    if (req.method() === "POST") {
      const item = req.postDataJSON();
      rows.unshift(item);
      return route.fulfill({ json: item, status: 201 });
    }
    if (req.method() === "PATCH") {
      const row = rows.find(
        (r) => new URL(req.url()).searchParams.get("id") === "eq." + r.id,
      );
      if (!row) return route.fulfill({ status: 404 });
      Object.assign(row, req.postDataJSON());
      return route.fulfill({ json: row });
    }
    return route.fulfill({ json: rows });
  });
});
for (const width of [360, 1280])
  test("create and preview poll " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).click();
    let reads = 0;
    page.on("request", (req) => {
      if (req.url().includes("/rest/v1/questions")) reads++;
    });
    await page.goto("./");
    await expect(page.locator("header a svg")).toHaveCSS(
      "background-color",
      "rgb(34, 79, 158)",
    );
    await expect(page.getByText("문제 내기로 가기")).toBeVisible();
    await expect(page.getByText("문제 내기로 가기")).toHaveCSS(
      "background-color",
      "rgb(49, 101, 196)",
    );
    expect(reads).toBe(0);
    await click("문제 만들기로 가기");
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
    await page.getByLabel("정답 3").check();
    await click("문제 등록");
    await expect(
      page.getByRole("heading", { name: "다시 볼 주제는?" }),
    ).toBeVisible();
    await expect(page.getByText("중앙값")).toBeVisible();
    const activeEye = (name: string) =>
      page.getByRole("button", { name, pressed: true }).locator("svg");
    await expect(activeEye("문제 보기")).toBeVisible();
    if (width === 360) await click("다크 모드");
    await click("정답 보기");
    await page.mouse.move(0, 0);
    await expect(activeEye("정답 보기")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "문제 보기" }).locator("svg"),
    ).toHaveCount(0);
    await expect(page.getByRole("button", { name: "정답 보기" })).toHaveCSS(
      "background-color",
      "rgb(49, 101, 196)",
    );
    if (width === 360) await click("라이트 모드");
    await expect(page.getByText("중앙값").locator("..")).toContainText(
      "✓ 정답",
    );
    await click("문제 보기");
    await expect(activeEye("문제 보기")).toBeVisible();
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
    await click("수정");
    await page.getByLabel("정답 2").check();
    await click("수정 저장");
    await expect(page.getByText("✓ 정답")).toHaveCount(0);
    await click("정답 보기");
    await page.mouse.move(0, 0);
    await expect(page.getByText("✓ 정답")).toBeVisible();
    reads = 0;
    await page.reload();
    await expect(page.getByText("문제 내기로 가기")).toBeVisible();
    expect(reads).toBe(0);
    await expect(page.getByText("연습이 더 필요합니까?")).toHaveCount(0);
    await click("문제 내기로 가기");
    await expect(page.getByText("연습이 더 필요합니까?")).toHaveCount(0);
    const numbers = page.getByRole("button", { name: "번호로 보기" });
    await expect(numbers).toHaveAttribute("aria-pressed", "true");
    await click("내용 보기");
    await expect(page.getByText("연습이 더 필요합니까?")).toBeVisible();
    await click("번호로 보기");
    await expect(page.getByText("연습이 더 필요합니까?")).toHaveCount(0);
    await click("내용 보기");
    await click("메뉴");
    await click("문제 내기로 가기");
    await expect(numbers).toHaveAttribute("aria-pressed", "true");
    await click("문제 1");
    await expect(page.getByText("✓ 정답")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "미리보기", pressed: true }),
    ).toBeVisible();
    await click("실시간 통계");
    await expect(page.getByText(/투표를 시작하면/)).toBeVisible();
    await expect(page.getByText("정답 보기")).toHaveCount(0);
    await click("메뉴");
    await click("문제 만들기로 가기");
    await page.getByRole("button", { name: /1주차/ }).click();
    await expect(page.getByText("기초 통계 › 1주차")).toBeVisible();
    await click("English");
    await click("Dark mode");
    await expect(
      page.getByRole("heading", { name: "연습이 더 필요합니까?" }),
    ).toBeVisible();
    await click("Log out");
    await expect(page.getByText("Sign in", { exact: true })).toBeVisible();
  });
test("failed insert retains draft", async ({ page }) => {
  await page.goto("./");
  await page.getByText("문제 만들기로 가기").click();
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

for (const label of ["문제 만들기로 가기", "문제 내기로 가기"]) {
  test("keeps menu stable while waiting for " + label, async ({ page }) => {
    await page.goto("./");
    const button = page.getByRole("button", { name: label });
    await expect(button).toBeVisible();
    const bounds = await button.boundingBox();
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(
      "**/rest/v1/questions*",
      async (route) => {
        await pending;
        await route.fulfill({ status: 403, json: { message: "denied" } });
      },
      { times: 1 },
    );
    await button.click();
    await expect(button).toHaveAttribute("aria-busy", "true");
    await expect(page.locator(".menu-spinner")).toBeVisible();
    await expect(page.getByText("교수자 메뉴")).toBeVisible();
    await expect(page.getByText("불러오는 중…")).toHaveCount(0);
    expect(await button.boundingBox()).toEqual(bounds);
    release();
    await expect(page.getByRole("alert")).toBeVisible();
    await button.click();
    await expect(page.getByText("등록된 문제가 없습니다.")).toBeVisible();
  });
}

for (const width of [360, 1280])
  test("group questions across courses " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.route("**/rest/v1/questions*", (r) =>
      r.fulfill({
        json: ["Alpha", "Beta"].map((course, i) => ({
          course,
          prompt: "Prompt " + i,
          id: String(i),
          topic: "",
          options: ["a", "b"],
          correct_index: null,
        })),
      }),
    );
    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).click();
    await page.goto("./");
    await click("문제 만들기로 가기");
    await click("그룹 만들기");
    await page.getByLabel("그룹 이름").fill("Review");
    const dialog = page.getByRole("dialog");
    const alpha = dialog.locator("summary").filter({ hasText: "Alpha" });
    await expect(dialog.getByRole("checkbox")).toHaveCount(2);
    await alpha.click();
    await expect(dialog.getByRole("checkbox")).toHaveCount(1);
    await alpha.click();
    await page.getByRole("checkbox", { name: /Alpha/ }).check();
    await alpha.click();
    await expect(alpha).toContainText("1개 선택");
    await expect(dialog.getByRole("checkbox")).toHaveCount(1);
    await page.getByRole("searchbox").fill("Beta");
    await page.getByRole("checkbox", { name: /Beta/ }).check();
    await click("그룹 저장");
    const list = page.getByRole("region", { name: "그룹 목록" });
    await expect(list.getByText("Prompt 0")).toBeVisible();
    await expect(list.getByText("Prompt 1")).toBeVisible();
    await click("그룹 수정");
    await expect(dialog.getByRole("checkbox")).toHaveCount(2);
    await expect(dialog.getByRole("checkbox", { name: /Alpha/ })).toBeChecked();
    await page.getByLabel("그룹 이름").fill("Recap");
    await click("그룹 저장");
    await expect(list.getByText("Recap")).toBeVisible();
    await page.reload();
    await click("문제 내기로 가기");
    const groups = page.getByRole("region", { name: "그룹에서 내기" });
    const heading = page.getByRole("heading", { name: "한 문제 내기" });
    const toggle = page.getByRole("button", { name: "번호로 보기" });
    await expect(heading).toBeVisible();
    const titleBox = (await heading.boundingBox())!;
    const box = (await toggle.boundingBox())!;
    expect(box.x).toBeGreaterThan(titleBox.x + titleBox.width);
    expect(
      Math.abs(box.y + box.height / 2 - titleBox.y - titleBox.height / 2),
    ).toBeLessThan(3);
    expect(box.width).toBeLessThan(100);
    await expect(toggle).toHaveCSS("background-color", "rgb(232, 240, 251)");
    await page
      .locator("aside")
      .screenshot({ path: "/tmp/picker-" + width + ".png" });
    await expect(
      groups.getByRole("button", { name: "Recap", exact: true }),
    ).toBeVisible();
    await click("내용 보기");
    await expect(groups.getByText(/Prompt/)).toHaveCount(0);
    await click("번호로 보기");
    await expect(page.getByText(/Prompt/)).toHaveCount(0);
    await groups.getByText("Recap").click();
    await expect(page.getByText("Recap · 1 / 2")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Prompt 0" })).toBeVisible();
    await expect(
      page.getByRole("checkbox", { name: /Prompt 1/ }),
    ).toBeChecked();
    await expect(page.getByRole("heading", { name: "Prompt 1" })).toHaveCount(
      0,
    );
  });
for (const kind of ["scale", "text"])
  test("create ungraded " + kind, async ({ page }) => {
    await page.goto("./");
    await page.getByText("문제 만들기로 가기").click();
    await page.getByText("문제 출제", { exact: true }).click();
    await page.locator("select").first().selectOption("new");
    await page.getByLabel("교과목 (필수) 이름").fill("가상 교과목");
    await page.locator("textarea").fill("가상 질문");
    await page
      .getByRole("button", { name: kind === "scale" ? /5점 척도/ : "주관식" })
      .click();
    await expect(page.getByRole("radio")).toHaveCount(0);
    const saved = page.waitForRequest(
      (r) => r.method() === "POST" && r.url().includes("/questions"),
    );
    await page.getByText("문제 등록", { exact: true }).click();
    expect((await saved).postDataJSON()).toMatchObject({
      kind,
      correct_index: null,
      options:
        kind === "scale"
          ? [
              "전혀 그렇지 않다",
              "그렇지 않다",
              "보통이다",
              "그렇다",
              "매우 그렇다",
            ]
          : [],
    });
  });
