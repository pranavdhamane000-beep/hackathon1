import { z } from "zod";
import { Day, Block, Id, Placement, sample, Catalog } from "./day";
export const blockSchema = z
  .strictObject({
    resource: z.string().min(1).max(80),
    from: z.int().min(0),
    to: z.int().max(1440),
  })
  .refine((b) => b.from < b.to);
const slot = z.strictObject({
  start: z.int().min(0).max(1439),
  duration: z.int().positive().optional(),
  teacher: z.string(),
  room: z.string(),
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
  catalog: z.custom<Catalog>().optional(),
  revision: z.int().nonnegative(),
  blocks: z.array(blockSchema),
  reports: z.array(blockSchema).optional(),
  rows: z.record(z.string(), entry),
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
  catalog: Catalog = sample,
) {
  const { lectures, windows, labs } = catalog;
  const l = lectures.find((a) => a.id === id)!;
  const errors: string[] = [];
  const duration = l.original.duration ?? 60;
  if (
    catalog.qualifications &&
    p.teacher !== l.original.teacher &&
    !catalog.qualifications.some(
      ([name, subject]) => name === p.teacher && subject === l.subject,
    )
  )
    errors.push("teacher-subject");

  if (
    !catalog.starts.includes(p.start) ||
    !catalog.teachers.includes(p.teacher) ||
    !catalog.rooms.includes(p.room) ||
    duration !== (p.duration ?? 60)
  )
    errors.push("unknown-slot");
  if ((l.kind === "lab") !== labs.includes(p.room)) errors.push("room-kind");
  for (const key of ["teacher", "room"] as const) {
    const retained = p.start === l.original.start && p[key] === l.original[key];
    if (
      !retained &&
      !windows.some(
        (w) =>
          w.resource === p[key] &&
          w.from <= p.start &&
          w.to >= p.start + duration,
      )
    )
      errors.push(key + "-window");
    if (
      blocks.some(
        (b) =>
          b.resource === p[key] &&
          p.start < b.to &&
          b.from < p.start + duration,
      )
    )
      errors.push(key + "-blocked");
  }
  for (const other of lectures) {
    const q = occupied[other.id];
    if (
      other.id === id ||
      !q ||
      q.start >= p.start + duration ||
      p.start >= q.start + (q.duration ?? 60)
    )
      continue;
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
  const c = day.catalog ?? sample;
  if (
    Object.keys(day.rows).length !== c.lectures.length ||
    day.blocks.some((b) => ![...c.rooms, ...c.teachers].includes(b.resource))
  )
    return ["invalid-resources"];
  for (const { id } of c.lectures) {
    if (!day.rows[id]) return ["missing"];
    const p = day.rows[id].placement;
    if (p) {
      errors.push(...issues(id, p, occupied, day.blocks, c));
      occupied[id] = p;
    }
  }
  return errors;
}
