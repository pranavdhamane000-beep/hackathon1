import { Day, Placement, sample, last, bounds } from "./day";
import { issues, validate, Occupied, mergeBlocks } from "./rules";

export function workload(day: Day, name: string, skip = "") {
  let minutes = 0,
    extra = 0;
  for (const l of (day.catalog ?? sample).lectures) {
    const p = day.rows[l.id].placement;
    if (p?.teacher === name && skip !== l.id) {
      minutes += p.duration ?? 60;
      if (name !== l.original.teacher) extra += p.duration ?? 60;
    }
  }
  return { minutes, extra };
}
function occupancy(day: Day): Occupied {
  return Object.fromEntries(
    Object.entries(day.rows).flatMap(([id, e]) =>
      e.placement ? [[id, e.placement]] : [],
    ),
  );
}
export function options(day: Day, id: string, start: number) {
  const c = day.catalog ?? sample,
    l = c.lectures.find((x) => x.id === id)!;
  const result: Placement[] = [];
  if (start + (l.original.duration ?? 60) > bounds(c).to) return result;
  const used = occupancy(day);
  for (const teacher of c.teachers) {
    const p = { ...l.original, start, teacher };
    if (
      issues(id, p, used, day.blocks, c).some(
        (x) => x.startsWith("teacher") || x === "class-busy",
      )
    )
      continue;
    for (const room of c.rooms) {
      const q = { ...p, room };
      if (!issues(id, q, used, day.blocks, c).length) result.push(q);
    }
  }
  return result.sort(
    (a, b) =>
      workload(day, a.teacher, id).minutes -
      workload(day, b.teacher, id).minutes,
  );
}
export function manual(day: Day, id: string, p: Placement): Day {
  const l = (day.catalog ?? sample).lectures.find((x) => x.id === id);
  if (
    !l ||
    p.start < last(day.rows[id]).start ||
    !options(day, id, p.start).some(
      (q) => q.teacher === p.teacher && q.room === p.room,
    )
  )
    throw Error(
      "Choose a free, qualified teacher and suitable room at the same or a later time.",
    );
  const next = { ...day, rows: { ...day.rows, [id]: { placement: p } } };
  if (validate(next).length) throw Error("Invalid placement.");
  return next;
}
export function qualify(day: Day, selection: string[][] | null): Day {
  const c = day.catalog ?? sample;
  if (
    selection?.some(
      ([name, subject]) =>
        !c.teachers.includes(name) ||
        !c.lectures.some((l) => l.subject === subject),
    )
  )
    throw Error("Unknown faculty or subject.");
  const catalog = { ...c };
  if (selection) catalog.qualifications = selection;
  else delete catalog.qualifications;
  const next = { ...day, catalog };
  if (validate(next).length)
    throw Error(
      "A current substitute would become ineligible. Reassign that lecture first.",
    );
  return next;
}
export function restore(day: Day, index: number) {
  const reports = [...(day.reports ?? day.blocks)];
  const [removed] = reports.splice(index, 1);
  if (!removed) throw Error("Report not found");
  const next = {
    ...day,
    reports,
    blocks: mergeBlocks(reports),
    rows: { ...day.rows },
  };
  const c = day.catalog ?? sample;
  for (const l of c.lectures) {
    const p = l.original,
      e = next.rows[l.id];
    if (![p.teacher, p.room].includes(removed.resource) && e.placement)
      continue;
    if (!issues(l.id, p, occupancy(next), next.blocks, c).length)
      next.rows[l.id] = { placement: p };
    else if (!e.placement) {
      const q = options(next, l.id, e.last.start)[0];
      next.rows[l.id] = q
        ? { placement: q }
        : {
            ...e,
            reason:
              "No eligible assignment at this time. Review the remaining restrictions.",
          };
    }
  }
  return next;
}
