import { test, expect } from "@playwright/test";
import { PGlite } from "@electric-sql/pglite";
import jsQR from "jsqr";
import { setup } from "../database";

test("instructor and independent student browsers share live SQL totals", async ({
  page,
  browser,
}) => {
  test.setTimeout(130000);
  const db = new PGlite();
  const student = await browser.newPage({
    viewport: { width: 360, height: 760 },
    locale: "ko-KR",
  });
  const second = await browser.newPage({ locale: "ko-KR" });
  try {
    await setup(db);
    await db.exec(`set role authenticated; set app.method='password'; set app.provider='email';
 select set_config('app.uid',md5('1'),false);
 insert into questions(id,course,prompt,options,correct_index) values(md5('q')::uuid,'course','fixture',array['alpha','beta'],0)`);
    await db.exec(`insert into questions(id,course,prompt,options) values(md5('next')::uuid,'course','second fixture',array['gamma','delta']);
    insert into questions(id,course,prompt,options,kind) values(md5('txt')::uuid,'course','개선할 점은?',array[]::text[],'text');
    insert into question_groups(id,name,question_ids) values(md5('g')::uuid,'Review',array[md5('q')::uuid,md5('next')::uuid]);`);
    const rows = (
      await db.query(
        "select id,course,topic,prompt,options,correct_index,kind from questions",
      )
    ).rows;
    const groups = (
      await db.query("select id,name,question_ids from question_groups")
    ).rows;
    await page.addInitScript(() =>
      localStorage.setItem(
        "sb-classpulse-test-auth-token",
        JSON.stringify({
          user: { id: "test" },
          access_token: "test",
          refresh_token: "test",
          expires_at: 4102444800,
          token_type: "bearer",
        }),
      ),
    );
    const actions: string[] = [];
    for (const tab of [page, student, second]) {
      await tab.route(
        "https://classpulse-test.supabase.co/**",
        async (route) => {
          const req = route.request();
          if (req.url().includes("/instructors"))
            return route.fulfill({ json: [{ user_id: "test" }] });
          if (req.url().includes("/question_groups"))
            return route.fulfill({ json: groups });
          if (req.url().includes("/questions"))
            return route.fulfill({ json: rows });
          const params = req.postDataJSON();
          const host = req.url().includes("/rpc/manage");
          if (host) actions.push(params.action);
          if (tab !== page) expect(host).toBe(false);
          const join = req.url().includes("join_room");
          const sql = host
            ? "select manage_quiz($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) as result"
            : join
              ? "select join_room($1) as result"
              : "select room_ballot($1,$2,$3,$4,$5) as result";
          const values = host
            ? [
                params.action,
                params.question ?? null,
                params.grouped ?? false,
                params.room ?? null,
                params.poll ?? null,
                params.seconds ?? null,
                params.changes ?? false,
                params.automatic ?? false,
                params.selected ?? null,
                params.room_title ?? null,
              ]
            : join
              ? [params.code]
              : [
                  params.poll,
                  params.participant,
                  params.seen ?? null,
                  params.selection ?? null,
                  params.reply ?? null,
                ];
          const row = (await db.query<{ result: object }>(sql, values)).rows[0];
          await route.fulfill({ json: row.result });
        },
      );
    }
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("./");
    await page.getByText("문제 내기로 가기").click();
    await page.getByText("문제 1").click();
    const link = await page.getByLabel("학생 참여 링크").inputValue();
    expect(new URL(link).pathname).toBe("/classpulse/student.html");
    await page.getByText("시뮬레이션 시작하기").click();
    await expect(page.getByText("시뮬레이션 · 가상 학생 50명")).toBeVisible();
    await expect(page.getByText("50명 응답")).toBeVisible({ timeout: 16000 });
    await page.getByText("마감하기").click();
    await page.getByText("재응시", { exact: true }).click();
    await expect(page.getByText("2차", { exact: true }).first()).toBeVisible();
    await page.getByText("시뮬레이션 종료").click();
    await expect(page.getByLabel("학생 참여 링크")).toHaveValue(link);
    expect(
      actions.every((action) => ["resume", "status"].includes(action)),
    ).toBe(true);
    const waiting = page.waitForEvent("popup");
    await page.getByText("참여코드/QR코드 보여주기").click();
    const lobby = await waiting;
    const screen = lobby.getByRole("dialog");
    await expect(screen.locator("h1 svg path")).toBeVisible();
    const code = await screen.locator("b").innerText();
    expect(code).toMatch(/^\d{3} \d{3}$/);
    const pixels = await screen
      .locator("svg[width='512']")
      .evaluate(async (svg) => {
        const img = new Image();
        img.src =
          "data:image/svg+xml;charset=utf-8," +
          encodeURIComponent(new XMLSerializer().serializeToString(svg));
        await img.decode();
        const c = document.createElement("canvas");
        c.width = c.height = 260;
        const ctx = c.getContext("2d")!;
        ctx.drawImage(img, 0, 0, 260, 260);
        return Array.from(ctx.getImageData(0, 0, 260, 260).data);
      });
    expect(jsQR(new Uint8ClampedArray(pixels), 260, 260)?.data).toBe(link);
    await screen.getByText("닫기").click();
    await student.goto(link);
    await second.goto("./student.html");
    await second.getByLabel("참여코드").fill(code);
    await second.getByText("참여하기").click();
    for (const tab of [student, second]) {
      await expect(tab.getByText(/입장 완료/)).toBeVisible();
      await expect(tab.getByText("alpha")).toHaveCount(0);
    }
    await expect(
      page.getByRole("status").filter({ hasText: "QR 참여자 2명" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "입장 마감", exact: true }).click();
    await expect(page.getByText("입장 마감됨")).toBeVisible();
    await student.reload();
    await expect(student.getByText(/입장 완료/)).toBeVisible();
    await expect(page.getByLabel("응답 방식")).toHaveValue("edit");
    await page.getByLabel("방 이름").fill("Morning class");
    await expect(page.getByText("정답 ✓")).toBeVisible();
    const opening = page.waitForEvent("popup");
    const stats = page.getByRole("button", { name: "실시간 통계" });
    const preview = page.getByRole("button", { name: "미리보기" });
    await expect(preview).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "시작하기", exact: true }).click();
    const screenWindow = await opening;
    await expect(screenWindow.locator("h1")).toHaveText("fixture");
    await expect(screenWindow.getByText("정답 ✓")).toHaveCount(0);
    await expect(stats).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("0명", { exact: true })).toHaveCount(2);
    await preview.click();
    await expect(page.getByText("0명", { exact: true })).toHaveCount(0);
    await stats.click();
    await expect(page.getByText("✓ 정답")).toHaveCount(0);
    await expect(page.getByLabel("학생 참여 링크")).toHaveValue(link);
    await student.getByText("alpha").click();
    await expect(student.getByText("1번 응답 완료")).toBeVisible();
    await second.getByText("beta").click();
    await expect(page.getByText("2명 응답")).toBeVisible();
    await student.getByText("beta").click();
    await expect(page.getByText("2명", { exact: true })).toBeVisible();
    await page.getByText("파이차트").click();
    await expect(page.getByText(/미응답/)).toBeVisible();
    await page.getByText("막대그래프").click();
    await student.reload();
    await expect(student.getByText("2번 응답 완료")).toBeVisible();
    expect(
      await student.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(360);
    await page.getByText("마감하기").click();
    await expect(page.getByText("최종 집계")).toBeVisible();
    await expect(student.getByText(/기다려/)).toBeVisible({
      timeout: 8000,
    });
    await expect(page.getByText("다음 문제 시작")).toHaveCount(0);
    await page.getByText("통계 보여주기").click();
    const iconURL = new URL("/classpulse/classpulse.png", page.url()).href;
    for (const tab of [page, student, screenWindow]) {
      await expect(tab.locator("link[rel=icon]")).toHaveJSProperty(
        "href",
        iconURL,
      );
    }
    // Decode the shared asset once in the main document, independent of popup visibility.
    const dimensions = await page.evaluate(async (url) => {
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (!response.ok) throw new Error("Icon HTTP " + response.status);
      const image = await createImageBitmap(await response.blob());
      const size = [image.width, image.height];
      image.close();
      return size;
    }, iconURL);
    expect(dimensions).toEqual([64, 64]);
    await expect(screenWindow.getByText("100%", { exact: true })).toBeVisible();
    await screenWindow.setViewportSize({ width: 1280, height: 720 });
    await expect(screenWindow.locator("main")).toHaveCSS("width", "1280px");
    await expect(screenWindow.locator("main")).toBeInViewport({ ratio: 1 });
    await expect(screenWindow.getByText("정답 ✓")).toHaveCount(0);
    await page.getByText("정답 공개").click();
    await expect(screenWindow.getByText("정답 ✓")).toBeVisible();
    await page.getByText("재응시", { exact: true }).click();
    await expect(screenWindow.getByText("정답 ✓")).toHaveCount(0);
    await expect(
      screenWindow.getByText("alpha", { exact: false }),
    ).toBeVisible();
    await student.getByText("alpha").click();
    await expect(page.getByText("1명 응답")).toBeVisible();
    await expect(page.getByText("2명", { exact: true })).toBeVisible();
    await expect(page.getByText("50%", { exact: true })).toBeVisible();
    await expect(page.getByText("1 / 2", { exact: true })).toBeVisible();
    await page.getByText("마감하기").click();
    await page.getByText("목록으로").click();
    await page.getByText("지난 투표 결과").click();
    await page.getByText("Morning class").click();
    await expect(page.getByText("2차", { exact: true }).first()).toBeVisible();
    await page.getByText("방 목록").click();
    await page.getByText("문제 목록", { exact: true }).click();
    await page.getByText("Review").click();
    await expect(page.getByText("Review · 1 / 2")).toBeVisible();
    await expect(page.locator("aside.poll-settings")).toBeInViewport({
      ratio: 1,
    });
    await expect(page.getByLabel("문제 넘기기")).toHaveValue("auto");
    await page.getByLabel("문제 넘기기").selectOption("manual");
    await page.getByRole("button", { name: "시작하기", exact: true }).click();
    const groupLink = await page.getByLabel("학생 참여 링크").inputValue();
    expect(groupLink).toContain("#room/");
    await student.goto(groupLink);
    await student.getByText("alpha").click();
    await expect(student.getByText("1번 응답 완료")).toBeVisible();
    await expect(student.getByText("gamma")).toHaveCount(0);
    await page.getByText("마감하기").click();
    await expect(student.getByText(/기다려/)).toBeVisible({ timeout: 8000 });
    await page.getByText("다음 문제 시작").click();
    await expect(page.getByText("Review · 2 / 2")).toBeVisible();
    await page.reload();
    await page.getByText("문제 내기로 가기").click();
    await page.getByText("Review").click();
    await expect(page.getByLabel("학생 참여 링크")).toHaveValue(groupLink);
    await expect(page.getByText("0명 응답")).toBeVisible();
    await student.getByText("delta").click();
    await expect(page.getByText("1명 응답")).toBeVisible();
    await page.getByText("마감하기").click();
    await expect(page.getByText(/그룹 완료/)).toBeVisible();
    await expect(student.getByText(/기다려/)).toBeVisible({
      timeout: 8000,
    });
    await page.getByText(/그룹 완료/).click();
    await expect(
      page.getByRole("heading", { name: /그룹 결과/ }),
    ).toBeVisible();
    await page.reload();
    await page.getByText("문제 내기로 가기").click();
    await page.getByText("Review").click();
    const classroom = page.waitForEvent("popup");
    await page.getByRole("button", { name: /Q1 · 1명 응답/ }).click();
    const results = await classroom;
    await expect(results.locator("h1")).toHaveText("fixture");
    await page.getByRole("button", { name: /Q2 · 1명 응답/ }).click();
    await expect(results.locator("h1")).toHaveText("second fixture");
    await page.getByText("파이차트").click();
    await expect(results.getByText(/미응답/)).toBeVisible();
    await page.getByText("막대그래프").click();
    await expect(results.getByText(/미응답/)).toHaveCount(0);
    await page.getByText("문제 목록", { exact: true }).click();
    await page.getByText("Review").click();
    await expect(page.getByText("Review · 1 / 2")).toBeVisible();
    const secondBox = page.getByRole("checkbox", { name: /second fixture/ });
    await expect(page.getByText("실시간 통계")).toHaveCount(0);
    await page.getByRole("button", { name: /second fixture/ }).click();
    await expect(page.getByText("gamma")).toBeVisible();
    await expect(secondBox).toBeChecked();
    await secondBox.uncheck();
    await page.getByRole("button", { name: "1. fixture" }).click();
    await expect(page.getByText("alpha")).toBeVisible();
    await page.getByRole("button", { name: /second fixture/ }).click();
    await expect(secondBox).not.toBeChecked();
    await expect(page.getByText("gamma")).toBeVisible();
    await secondBox.check();
    await expect(page.getByLabel("문제 넘기기")).toHaveValue("auto");
    await page.getByRole("button", { name: "2번 위로" }).click();
    await page.getByRole("checkbox").last().uncheck();
    await expect(page.getByText("Review · 1 / 1")).toBeVisible();
    await page.getByRole("checkbox").last().check();
    await page.getByLabel("문제당 시간(초)").fill("5");
    const autoLink = await page.getByLabel("학생 참여 링크").inputValue();
    expect(autoLink).not.toBe(groupLink);
    await student.goto(autoLink);
    await expect(student.getByText(/입장 완료/)).toBeVisible();
    const waitForQR = page.waitForEvent("popup");
    await page.getByText("참여코드/QR코드 보여주기").click();
    const projector = await waitForQR;
    await expect(projector.locator("h1 svg path")).toBeVisible();
    await expect(projector.locator("h1 svg")).toHaveCSS(
      "background-color",
      "rgb(34, 79, 158)",
    );
    await projector
      .getByRole("button", { name: "입장 마감", exact: true })
      .click();
    await expect(
      projector.getByText("신규 입장이 마감되었습니다."),
    ).toBeVisible();
    await expect(projector.locator("svg[width='512']")).toHaveCount(0);
    await second.goto(autoLink);
    await expect(second.getByText("신규 입장이 마감되었습니다.")).toBeVisible();
    await projector.getByText("시작하기").click();
    await expect(projector.getByRole("dialog")).not.toBeVisible();
    await expect(projector.locator("h1")).toHaveText("second fixture");
    await expect(projector.getByText("gamma", { exact: false })).toBeVisible();
    await expect(student.getByText("gamma")).toBeVisible();
    await expect(student.getByText("alpha")).toBeVisible({ timeout: 8000 });
    await expect(page.getByText("Review · 2 / 2")).toBeVisible();
    await expect(page.getByText(/그룹 완료/)).toBeVisible({ timeout: 8000 });
    await expect(page.getByText("통계 보여주기")).toBeVisible();
    await page.getByText("재응시", { exact: true }).click();
    await expect(student.getByText("alpha")).toBeVisible();
    await expect(page.getByText("Review · 2 / 2")).toBeVisible();
    await page.getByText("마감하기").click();
    await page.getByText(/그룹 완료/).click();
    await expect(
      page.getByRole("heading", { name: /그룹 결과/ }),
    ).toBeVisible();
    await expect(student.getByText(/마감되었거나/)).toBeVisible({
      timeout: 8000,
    });
    await page.getByText("문제 목록", { exact: true }).click();
    await page.getByText("문제 3", { exact: true }).click();
    const popup = page.waitForEvent("popup");
    await student.goto(await page.getByLabel("학생 참여 링크").inputValue());
    await page.getByRole("button", { name: "시작하기", exact: true }).click();
    await student.getByLabel("주관식 답변").fill("예시 숨김단어!");
    await student.getByText("답변 제출", { exact: true }).click();
    await expect(student.getByText("답변 제출 완료")).toBeVisible();
    await page.getByRole("button", { name: "숨김단어" }).click();
    await page.getByText("원문 보기").click();
    await expect(page.getByText("예시 •••!")).toBeVisible();
    await page.getByText("마감하기").click();

    await page.getByText("통계 보여주기").click();
    const projected = await popup;
    await expect(projected.getByText("예시 •••!")).toBeVisible();
    await expect(projected.getByText(/숨김단어/)).toHaveCount(0);
  } finally {
    await student.close();
    await second.close();
    await db.close();
  }
});
