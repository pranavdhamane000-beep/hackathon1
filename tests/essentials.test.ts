import { expect, it } from "vitest";
import { initialDay, sample } from "../src/lib/day";
import { preview } from "../src/lib/solve";
import { apply } from "../src/lib/session";
import { options, manual, restore, qualify } from "../src/lib/choices";
import { workspace, transition, summary } from "../src/lib/workspace";
import { activeNotices } from "../src/lib/notices";
import { formatDatesInText } from "../src/lib/dates";
const block = { resource: "Patil", from: 660, to: 780 };
it("supports checked alternatives, undo, redo, release and history", () => {
  const d = initialDay(),
    r = preview(d, [block], "later");
  expect(options(r.next, "b-dsa", 660).map((p) => p.teacher)).toContain(
    "Deshmukh",
  );
  const chosen = preview(d, [block], "later", {
    "b-dsa": { start: 660, teacher: "Deshmukh", room: "302" },
  });
  const a = apply(d, chosen, false);
  expect(a.rows["b-dsa"].placement?.teacher).toBe("Deshmukh");
  expect(() =>
    manual(a, "b-dsa", { ...sample.lectures[2].original }),
  ).toThrow();
  expect(restore(a, 0).rows["b-dsa"].placement?.teacher).toBe("Patil");
  const w = workspace(d);
  const saved = transition(w, {
    action: "apply",
    proposal: chosen,
    approveMoves: false,
  });
  const undo = transition(saved, { action: "undo" });
  expect(undo.day.rows).toEqual(d.rows);
  const redo = transition(undo, { action: "redo" });
  expect(redo.day.rows).toEqual(a.rows);
  expect(summary(redo).log).toHaveLength(3);
  expect(redo.day.revision).toBe(3);
});
it("maps subjects and balances replacement minutes", () => {
  const d = initialDay();
  const limited = qualify(d, [["Deshmukh", "DSA"]]);
  expect(
    preview(limited, [block], "later").next.rows["b-dsa"].placement?.teacher,
  ).toBe("Deshmukh");
  expect(() =>
    manual(limited, "b-dsa", { start: 660, teacher: "Joshi", room: "302" }),
  ).toThrow();
  const full = preview(d, [{ ...block, from: 600 }], "later").next;
  expect(full.rows["a-dsa"].placement?.teacher).toBe("Joshi");
  expect(full.rows["b-dsa"].placement?.teacher).toBe("Deshmukh");
});
it("keeps named schedules and dates independent", () => {
  const w = workspace(initialDay()),
    date = summary(w).date;
  const other = transition(w, { action: "copy", name: "Second", date });
  const a = transition(other, {
    action: "apply",
    proposal: preview(other.day, [block], "later"),
    approveMoves: false,
  });
  const first = transition(a, { action: "switch", index: 0 });
  expect(first.day.blocks).toEqual([]);
  const next = transition(first, {
    action: "copy",
    name: summary(first).name,
    date: "2030-04-01",
  });
  expect(summary(next).sheets).toHaveLength(3);
  expect(transition(next, { action: "switch", index: 1 }).day.blocks).toEqual([
    block,
  ]);
  expect(summary(next).log[0].detail[0]).toContain("Main timetable · ");
  expect(summary(next).log[0].detail[0]).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  expect(formatDatesInText("Main timetable · 2026-12-27")).toBe(
    "Main timetable · 27 Dec 2026",
  );
});
it("keeps active student notices across manual reassignment, undo and redo", () => {
  const fullBlock = { resource: "Patil", from: 600, to: 780 };
  const w = workspace(initialDay());
  const applied = transition(w, {
    action: "apply",
    proposal: preview(w.day, [fullBlock], "later"),
    approveMoves: false,
  });
  expect(Object.keys(activeNotices(applied.day, "2026-12-26")).sort()).toEqual([
    "SY-A",
    "SY-B",
  ]);
  const manualEdit = transition(applied, {
    action: "manual",
    id: "b-dsa",
    placement: { start: 660, teacher: "Joshi", room: "302" },
  });
  const afterManual = activeNotices(manualEdit.day, "2026-12-26");
  expect(afterManual["SY-A"]).toContain("SY-A · 26 Dec 2026");
  expect(afterManual["SY-B"]).toContain("Joshi");
  const undone = transition(manualEdit, { action: "undo" });
  expect(Object.keys(activeNotices(undone.day, "2026-12-26")).sort()).toEqual([
    "SY-A",
    "SY-B",
  ]);
  const undoneAll = transition(undone, { action: "undo" });
  expect(activeNotices(undoneAll.day, "2026-12-26")).toEqual({});
  const redone = transition(undoneAll, { action: "redo" });
  expect(Object.keys(activeNotices(redone.day, "2026-12-26")).sort()).toEqual([
    "SY-A",
    "SY-B",
  ]);
});
