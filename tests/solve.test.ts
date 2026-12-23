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
    teacher: "Deshmukh",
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
it("prefers least-loaded teacher before higher-loaded teachers", () => {
  const d = {
    version: 1 as const,
    revision: 0,
    blocks: [],
    catalog: {
      teachers: ["Joshi", "Kulkarni", "Deshmukh", "Patil"],
      rooms: ["301", "302", "303"],
      labs: [],
      starts: [540, 600, 660, 720],
      lectures: [
        {
          id: "j1",
          group: "TY-A",
          subject: "Math",
          kind: "classroom" as const,
          original: { start: 540, teacher: "Joshi", room: "301" },
        },
        {
          id: "j2",
          group: "TY-B",
          subject: "Math",
          kind: "classroom" as const,
          original: { start: 600, teacher: "Joshi", room: "301" },
        },
        {
          id: "k1",
          group: "TY-C",
          subject: "DBMS",
          kind: "classroom" as const,
          original: { start: 600, teacher: "Kulkarni", room: "302" },
        },
        {
          id: "p1",
          group: "SY-B",
          subject: "DSA",
          kind: "classroom" as const,
          original: { start: 660, teacher: "Patil", room: "302" },
        },
        {
          id: "p2",
          group: "SY-A",
          subject: "OS",
          kind: "classroom" as const,
          original: { start: 720, teacher: "Patil", room: "301" },
        },
      ],
      windows: [
        { resource: "Joshi", from: 660, to: 780 },
        { resource: "Kulkarni", from: 660, to: 780 },
        { resource: "Deshmukh", from: 660, to: 780 },
      ],
    },
    rows: {
      j1: { placement: { start: 540, teacher: "Joshi", room: "301" } },
      j2: { placement: { start: 600, teacher: "Joshi", room: "301" } },
      k1: { placement: { start: 600, teacher: "Kulkarni", room: "302" } },
      p1: { placement: { start: 660, teacher: "Patil", room: "302" } },
      p2: { placement: { start: 720, teacher: "Patil", room: "301" } },
    },
  };
  const r = preview(d, [out("Patil", 660)], "later");
  expect(validate(r.next)).toEqual([]);
  const assigned = [
    r.next.rows["p1"].placement?.teacher,
    r.next.rows["p2"].placement?.teacher,
  ].sort();
  expect(assigned).toEqual(["Deshmukh", "Kulkarni"]);
});
