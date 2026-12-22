import { it, expect } from "vitest";
import { initialDay, lectures, windows } from "../src/lib/day";
it("fixture matches brief", () => {
  expect(
    lectures.map((l) => [l.group, l.subject, ...Object.values(l.original)]),
  ).toEqual([
    ["SY-A", "DSA", 600, "Patil", "301"],
    ["SY-A", "DBMS Lab", 660, "Kulkarni", "Lab 2"],
    ["SY-B", "DSA", 660, "Patil", "302"],
    ["SY-B", "Maths", 720, "Joshi", "302"],
  ]);
  expect(windows.map((w) => [w.resource, w.from, w.to])).toEqual([
    ["Joshi", 600, 720],
    ["Deshmukh", 660, 780],
    ["Kulkarni", 720, 780],
    ["303", 600, 780],
    ["Lab 1", 720, 780],
  ]);
  const d = initialDay();
  expect(d.revision).toBe(0);
  expect(d.blocks).toEqual([]);
  expect(d.rows).not.toBe(initialDay().rows);
});
