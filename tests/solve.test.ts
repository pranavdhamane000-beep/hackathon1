import { it, expect } from "vitest";
import { initialDay, Block, teachers } from "../src/lib/day";
import { preview } from "../src/lib/solve";
import { validate } from "../src/lib/rules";
const out = (resource: Block["resource"], from = 600, to = 780) => ({
  resource,
  from,
  to,
});
function solve(blocks: Block[], mode: "same" | "later" = "later") {
  const d = initialDay();
  const r = preview(d, blocks, mode);
  expect(d).toEqual(initialDay());
  expect(validate(r.next)).toEqual([]);
  return r;
}
it("Patil after 11", () => {
  const r = solve([out("Patil", 660)]);
  expect(r.affected).toEqual(["b-dsa"]);
  expect(r.moves).toEqual([]);
  expect(r.next.rows["b-dsa"].placement).toEqual({
    teacher: "Joshi",
    room: "302",
    start: 660,
  });
});
it("lab outage", () => {
  const b = [out("Lab 2")];
  expect(solve(b, "same").next.rows["a-lab"]).toMatchObject({
    placement: null,
    reason: expect.stringMatching(/lab/i),
  });
  const r = solve(b);
  expect(r.moves).toEqual(["a-lab"]);
  expect(r.next.rows["a-lab"].placement).toEqual({
    teacher: "Kulkarni",
    room: "Lab 1",
    start: 720,
  });
});
it("shared capacity", () => {
  const b = [out("Patil"), out("Joshi")];
  const r = solve(b);
  expect(r.moves).toEqual(["a-dsa"]);
  expect(r.next.rows["a-dsa"].placement).toMatchObject({
    start: 720,
    room: "303",
  });
  expect(r.next.rows["b-dsa"].placement?.teacher).toBe("Deshmukh");
  expect(r.next.rows["b-math"].placement?.teacher).not.toBe(
    r.next.rows["a-dsa"].placement?.teacher,
  );
  const partial = solve([...b, out("303")]);
  expect(partial.next.rows["a-dsa"].placement).toBeNull();
  expect(
    Object.values(partial.next.rows).filter((e) => e.placement),
  ).toHaveLength(3);
  const one = solve(
    [out("Patil", 660, 720), out("Kulkarni", 660, 720), out("Joshi", 660, 720)],
    "same",
  );
  expect(one.next.rows["a-lab"].placement?.teacher).toBe("Deshmukh");
  expect(one.next.rows["b-dsa"].placement).toBeNull();
  expect(
    Object.values(solve(teachers.map((t) => out(t))).next.rows).every(
      (e) => !e.placement,
    ),
  ).toBe(true);
});
