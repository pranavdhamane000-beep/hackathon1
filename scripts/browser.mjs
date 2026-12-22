import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
await mkdir(".local", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) =>
    console.log("PAGE ERROR", e.message.slice(0, 200)),
  );
  const url = process.env.BASE_URL || "http://127.0.0.1:3100";
  await page.goto(url, { waitUntil: "networkidle", timeout: 45000 });
  const snap = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: ".local/" + name + ".png" });
  };
  async function widths(name) {
    for (const width of [1440, 1024, 768, 390, 375, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await snap(name + width);
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  }
  await widths("home");
  await page
    .getByRole("link", { name: /Open dashboard/ })
    .first()
    .click();
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const report = async (text) => {
    await page.locator("textarea").fill(text);
    await button("Review changes");
    await page.getByText("Review proposal", { exact: true }).waitFor();
  };
  await page.locator("textarea").waitFor({ timeout: 30000 });
  await widths("dash");
  const patil = "Patil sir is on leave after 11";
  await report(patil);
  await snap("review");
  await button("Discard");
  await report(patil);
  await button("Apply changes");
  await button("Copy notice");
  assert.match(
    await page.evaluate(() => navigator.clipboard.readText()),
    /SY-B.*DSA.*Joshi/s,
  );
  await page.reload();
  await report("Joshi is unavailable from 11 to 12");
  await button("Apply changes");
  await page
    .getByText(/Deshmukh in Room 302/)
    .first()
    .waitFor();
  await report("Lab 2 PCs are down today");
  await button("Keep original times");
  await page
    .getByText(/No free lab/)
    .first()
    .waitFor();
  await button("Discard");
  await report("Lab 2 PCs are down today");
  await button("Approve move and apply");
  await page
    .getByText(/Kulkarni in Lab 1/)
    .first()
    .waitFor();
  await snap("done");
  assert.equal(await page.locator("header button.reset").count(), 0);
  await page.context().clearCookies();
  await page.reload();
  await page.locator("textarea:enabled").waitFor();
  await report(patil);
  await page.route(
    "**/api/day",
    (route) => route.fulfill({ status: 503, json: {} }),
    { times: 1 },
  );
  await button("Apply changes");
  await button("Reload timetable");
  await page.locator("textarea:enabled").waitFor();
  assert.equal(await page.locator(".updated").count(), 0);
  await report(patil);
  const other = await page.context().newPage();
  await other.goto(url + "/dashboard");
  await other.locator("textarea").fill("Room 301 is closed today");
  await other.getByRole("button", { name: "Review changes" }).click();
  await other.getByRole("button", { name: "Apply changes" }).click();
  await other.getByText("Changes saved.").waitFor();
  await button("Apply changes");
  await page.getByText(/changed in another tab/).waitFor();
  await other.close();
  await page.route(
    "**/api/interpret",
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 900));
      await route.continue();
    },
    { times: 1 },
  );
  await page.locator("textarea").fill(patil);
  const lateResponse = page.waitForResponse((r) =>
    r.url().endsWith("/api/interpret"),
  );
  await button("Review changes");
  await page.locator("textarea").fill("Updated report");
  await (await lateResponse).finished();
  await page.waitForLoadState("networkidle");
  assert.equal(await page.locator(".proposal").count(), 0);
  console.log(
    "PASS viewport checks, approval, notices, sequential repairs, stale responses",
  );
} finally {
  await browser.close();
}
