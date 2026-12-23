import { it, expect } from "vitest";
import { initialDay, Block } from "../src/lib/day";
import { preview } from "../src/lib/solve";
import { apply } from "../src/lib/session";
import { notices } from "../src/lib/notices";
const d = initialDay(),
  p: Block = { resource: "Patil", from: 660, to: 780 },
  deshmukh: Block = { resource: "Deshmukh", from: 660, to: 720 },
  j: Block = { resource: "Joshi", from: 660, to: 720 },
  l: Block = { resource: "Lab 2", from: 600, to: 780 };
it("repair a repair", () => {
  const a = apply(d, preview(d, [p], "later"), false),
    r = preview(a, [deshmukh], "later");
  expect(r.invalidated).toEqual(["b-dsa"]);
  const b = apply(a, r, false);
  expect(b.revision).toBe(2);
  expect(b.blocks).toHaveLength(2);
  expect(b.rows["b-math"]).toEqual(d.rows["b-math"]);
  expect(notices(a, b)).toEqual({
    "SY-B": expect.stringMatching(/DSA.*11 AM.*12 PM.*Joshi.*Room 302/),
  });
  const c = apply(b, preview(b, [l], "later"), true);
  expect(c.rows["b-dsa"]).toEqual(b.rows["b-dsa"]);
  expect(notices(b, c)["SY-A"]).toMatch(/11 AM.*12 PM.*1 PM.*Lab 1/);
  const fail = preview(c, [{ ...l, resource: "Lab 1" }], "later");
  expect(fail.invalidated).toEqual(["a-lab"]);
  expect(fail.next.rows["a-lab"].placement).toBeNull();
});
it("commit guards", () => {
  const r = preview(d, [l], "later");
  expect(() => apply(d, r, false)).toThrow();
  const a = apply(d, preview(d, [l], "same"), false);
  expect(notices(d, a)).toEqual({});
  expect(() => apply(a, r, true)).toThrow();
  expect(apply(a, preview(a, [l], "later"), true)).toEqual(a);
  r.next.rows["b-math"].placement = null;
  expect(() => apply(d, r, true)).toThrow();
  const b = apply(d, preview(d, [j], "later"), false);
  expect(preview(b, [p], "later").next.rows["b-dsa"].placement?.teacher).toBe(
    "Deshmukh",
  );
});
