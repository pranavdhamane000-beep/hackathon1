import { it, expect } from "vitest";
import { initialDay, Block, Placement } from "../src/lib/day";
import { validate, issues, mergeBlocks } from "../src/lib/rules";
const p: Placement = { start: 660, teacher: "Joshi", room: "302" };
it("independent clashes", () => {
  expect(issues("b-dsa", p, {}, [])).toEqual([]);
  expect(issues("b-dsa", p, { "a-lab": p, "b-math": p }, [])).toEqual(
    expect.arrayContaining(["teacher-busy", "room-busy", "class-busy"]),
  );
});
it("resource rules", () => {
  for (const room of ["303", "Lab 1"] as const)
    expect(issues("a-lab", { ...p, room }, {}, []).length).toBeGreaterThan(0);
  expect(issues("a-dsa", { ...p, room: "301" }, {}, [])).toContain(
    "room-window",
  );
  expect(validate(initialDay())).toEqual([]);
  for (const bad of [{ start: 620 }, { room: "405" }]) {
    const d = initialDay();
    Object.assign(d.rows["b-dsa"].placement!, bad);
    expect(validate(d).length).toBeGreaterThan(0);
  }
  const d = initialDay();
  Reflect.deleteProperty(d.rows, "a-lab");
  expect(validate(d).length).toBeGreaterThan(0);
});
it("period boundaries", () => {
  const b: Block = { resource: "Joshi", from: 719, to: 720 };
  expect(issues("b-dsa", p, {}, [b])).toContain("teacher-blocked");
  expect(issues("b-math", { ...p, start: 720 }, {}, [b])).toEqual([]);
  expect(
    issues("a-dsa", { ...p, start: 600, room: "301" }, {}, [
      { ...b, from: 660 },
    ]),
  ).toEqual([]);
  expect(mergeBlocks([b, b, { ...b, from: 660 }])).toEqual([
    { ...b, from: 660 },
  ]);
});
