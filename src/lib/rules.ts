import { z } from "zod";
import {
  Block,
  Day,
  Id,
  Placement,
  ids,
  lectures,
  rooms,
  teachers,
  starts,
  windows,
} from "./day";
export const blockSchema = z
  .strictObject({
    resource: z.enum([...teachers, ...rooms]),
    from: z.int().min(600),
    to: z.int().max(780),
  })
  .refine((b) => b.from < b.to);
const slot = z.strictObject({
  start: z.literal(starts),
  teacher: z.enum(teachers),
  room: z.enum(rooms),
});
const entry = z.union([
  z.strictObject({ placement: slot }),
  z.strictObject({
    placement: z.null(),
    last: slot,
    reason: z.string().min(1),
  }),
]);
export const daySchema = z.strictObject({
  version: z.literal(1),
  revision: z.int().nonnegative(),
  blocks: z.array(blockSchema),
  rows: z.record(z.enum(ids), entry),
});
export function mergeBlocks(blocks: Block[]) {
  const result: Block[] = [];
  for (const b of [...blocks].sort(
    (a, b) => a.resource.localeCompare(b.resource) || a.from - b.from,
  )) {
    const prev = result.at(-1);
    if (prev?.resource === b.resource && prev.to >= b.from)
      prev.to = Math.max(b.to, prev.to);
    else result.push({ ...b });
  }
  return result;
}
export type Occupied = Partial<Record<Id, Placement>>;
export function issues(
  id: Id,
  p: Placement,
  occupied: Occupied,
  blocks: Block[],
) {
  const l = lectures[ids.indexOf(id)];
  const errors: string[] = [];
  if ((l.kind === "lab") !== p.room.startsWith("Lab")) errors.push("room-kind");
  for (const key of ["teacher", "room"] as const) {
    const retained = p.start === l.original.start && p[key] === l.original[key];
    if (
      !retained &&
      !windows.some(
        (w) =>
          w.resource === p[key] && w.from <= p.start && w.to >= p.start + 60,
      )
    )
      errors.push(key + "-window");
    if (
      blocks.some(
        (b) => b.resource === p[key] && p.start < b.to && b.from < p.start + 60,
      )
    )
      errors.push(key + "-blocked");
  }
  for (const other of lectures) {
    const q = occupied[other.id];
    if (other.id === id || !q || Math.abs(q.start - p.start) >= 60) continue;
    if (q.teacher === p.teacher) errors.push("teacher-busy");
    if (q.room === p.room) errors.push("room-busy");
    if (other.group === l.group) errors.push("class-busy");
  }
  return errors;
}
export function validate(day: Day) {
  if (!daySchema.safeParse(day).success) return ["invalid-day"];
  const occupied: Occupied = {};
  const errors: string[] = [];
  for (const id of ids) {
    const p = day.rows[id].placement;
    if (p) {
      errors.push(...issues(id, p, occupied, day.blocks));
      occupied[id] = p;
    }
  }
  return errors;
}
