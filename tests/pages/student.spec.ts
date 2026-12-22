import { readdirSync, readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";

test("Pages only serves the student entry at both project URLs", async ({ page }) => {
  expect(readdirSync("dist-pages").sort()).toEqual([
    "assets", "index.html", "qr-licenses.txt", "student.html",
  ]);
  expect(readFileSync("dist-pages/index.html", "utf8")).toEqual(
    readFileSync("dist-pages/student.html", "utf8"),
  );
  for (const path of ["./", "student.html"]) {
    await page.goto(path);
    await expect(page.getByText("참여코드", { exact: true })).toBeVisible();
    await expect(page).toHaveTitle("ClassPulse · Vote");
  }
});

test("Pages QR link opens the room without losing its fragment", async ({ page }) => {
  const poll = "00000000-0000-4000-8000-000000000001";
  const endpoint = "https://classpulse-test.supabase.co/rest/v1/rpc/room_ballot";
  await page.route(endpoint, (route) => route.fulfill({ json: { idle: true } }));
  const ballot = page.waitForRequest(
    (request) => request.url() === endpoint && request.method() === "POST",
  );
  await page.goto(`./#room/${poll}`);
  expect((await ballot).postDataJSON()).toMatchObject({ poll });
});
