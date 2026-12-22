import { it, expect } from "vitest";
import { migrate, loadDay, saveDay, createDay } from "../src/server/days";
import { preview } from "../src/lib/solve";
it("isolates days and rejects concurrent stale saves", async () => {
  await migrate();
  await migrate();
  const a = await createDay(),
    b = await createDay();
  const d = await loadDay(a);
  const r = preview(d, [{ resource: "Patil", from: 660, to: 780 }], "later");
  expect(
    (await Promise.all([saveDay(a, 0, r.next), saveDay(a, 0, r.next)])).sort(),
  ).toEqual([false, true]);
  expect(await loadDay(a)).toEqual(r.next);
  expect(await loadDay(b)).toEqual(d);
  expect(await saveDay(a, 1, { ...d, revision: 2 })).toBe(true);
  expect((await loadDay(a)).revision).toBe(2);
}, 30000);
