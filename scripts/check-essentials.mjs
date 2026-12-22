import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 1400, height: 940 } });
p.setDefaultTimeout(14000);
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const see = (t) => p.getByText(t, { exact: true }).first().waitFor();
const shot = (name) => p.screenshot({ path: ".local/" + name + ".png" });
p.on("pageerror", (e) => console.log(e.message.slice(0, 120)));
try {
  await p.goto("http://127.0.0.1:3100/dashboard");
  await see("Manage");
  await shot("toolbar");
  await p.setViewportSize({ width: 375, height: 880 });
  await shot("mobiletools");
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    375,
  );
  await p.setViewportSize({ width: 1400, height: 940 });
  await p.locator("textarea").fill("Patil is absent after 11");
  await click("Review changes");
  await p.locator(".alt select").selectOption({ index: 2 });
  await click("Apply changes");
  await see("Changes saved.");
  await click("Undo");
  await see("Change undone.");
  await click("Redo");
  await see("Change redone.");
  await click("History");
  await see("Reported disruption");
  await click("Close");
  p.once("dialog", (d) => d.accept());
  await click("Remove");
  await see("Restriction removed. Check the updated assignments.");
  console.log("repair, choices, undo, redo, history and removal OK");
  await click("Faculty");
  await p.getByLabel("Require matching subjects").check();
  await p
    .locator(".facultyLine")
    .filter({ hasText: "Deshmukh" })
    .getByLabel("DSA")
    .check();
  await click("Save faculty settings");
  await see("Faculty settings saved.");
  await click("Assign");
  await p.locator("dialog.manage select").first().selectOption("b-dsa");
  await p.locator("dialog.manage select").last().selectOption({ index: 0 });
  await click("Apply assignment");
  await see("Assignment saved.");
  await click("Manage");
  await click("New timetable");
  await p.getByLabel("Timetable name").fill("Engineering");
  await click("Copy and open");
  await p.locator("dialog.manage").waitFor({ state: "hidden" });
  await p.locator(".week button[aria-pressed=false]").first().click();
  await click("Copy and open");
  await p.locator("dialog.manage").waitFor({ state: "hidden" });
  await p.reload();
  await see("Manage");
  assert.equal(
    await p.getByLabel("Saved timetable", { exact: true }).inputValue(),
    "Engineering",
  );
  assert.equal(await p.locator(".week .exists").count(), 2);
  console.log("mapping, manual, named dates and refresh OK");
  for (const type of ["PDF", "CSV"]) {
    await click("Export");
    const dl = p.waitForEvent("download");
    await click("Download " + type);
    const file = await dl;
    const data = await readFile(await file.path());
    assert.ok(
      type === "PDF"
        ? data.toString("ascii", 0, 4) === "%PDF"
        : data.toString().includes("Engineering"),
    );
    console.log(type, data.length);
  }
} catch (e) {
  await shot("failure");
  throw e;
} finally {
  await b.close();
}
