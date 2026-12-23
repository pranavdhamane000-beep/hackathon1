import {
  Block,
  Day,
  Id,
  Placement,
  sample,
  bounds,
  last,
  label,
  period,
} from "./day";
import { Occupied, issues, mergeBlocks, validate } from "./rules";
export type Preview = {
  choices: Record<string, Placement>;
  base: number;
  add: Block[];
  mode: "same" | "later";
  next: Day;
  affected: Id[];
  invalidated: Id[];
  moves: Id[];
  reasons: Partial<Record<Id, string>>;
  duplicate: boolean;
};
export const changed = (p: Placement, q: Placement) =>
  p.teacher !== q.teacher || p.start !== q.start || p.room !== q.room;
function better(score: number[], best: number[]) {
  for (let i = 0; i < score.length; i++)
    if (score[i] !== best[i]) return score[i] < best[i];
  return false;
}
export function preview(
  day: Day,
  add: Block[],
  mode: Preview["mode"],
  choices: Record<string, Placement> = {},
): Preview {
  const catalog = day.catalog ?? sample,
    { lectures, teachers, rooms, starts } = catalog,
    ids = lectures.map((l) => l.id);
  let budget = 100000;
  const blocks = mergeBlocks([...day.blocks, ...add]);
  const duplicate = JSON.stringify(blocks) === JSON.stringify(day.blocks);
  const old = (id: Id) => last(day.rows[id]);
  const affected = duplicate
    ? []
    : ids.filter(
        (id) =>
          !day.rows[id].placement ||
          issues(id, old(id), {}, blocks, catalog).length,
      );
  const invalidated = affected.filter(
    (id) =>
      day.rows[id].placement &&
      changed(old(id), lectures[ids.indexOf(id)].original),
  );
  const fixed: Occupied = {};
  const end = bounds(catalog).to;
  for (const [id, p] of Object.entries(choices)) {
    if (
      !affected.includes(id) ||
      p.start < old(id).start ||
      p.start + (p.duration ?? 60) > end ||
      (mode === "same" && p.start !== old(id).start)
    )
      throw Error("Invalid selection");
    fixed[id] = p;
  }
  const pending = affected.filter((id) => !Object.hasOwn(choices, id));
  for (const id of ids)
    if (!affected.includes(id) && day.rows[id].placement) fixed[id] = old(id);
  for (const [id, p] of Object.entries(choices))
    if (issues(id, p, fixed, blocks, catalog).length)
      throw Error("Selection conflicts");
  const occupied = { ...fixed };
  let winner: Occupied = { ...fixed },
    best = [Infinity];
  function search(
    index: number,
    later: boolean,
    missing = 0,
    moved = 0,
    edits = 0,
    delay = 0,
  ) {
    if (budget <= 0) return;
    if (missing > best[0]) return;
    if (index === pending.length) {
      const workload = new Map<string, number>();
      const totalWorkload = new Map<string, number>();
      for (const l of lectures) {
        const p = occupied[l.id];
        if (!p) continue;
        const dur = p.duration ?? 60;
        totalWorkload.set(p.teacher, (totalWorkload.get(p.teacher) ?? 0) + dur);
        if (p.teacher !== l.original.teacher)
          workload.set(p.teacher, (workload.get(p.teacher) ?? 0) + dur);
      }
      const score = [
        missing,
        moved,
        edits,
        delay,
        ...affected.map((id) => (occupied[id] ? 0 : 1)),
        [...totalWorkload.values()].reduce((s, v) => s + v * v, 0),
        [...workload.values()].reduce((s, v) => s + v * v, 0),
      ];
      if (better(score, best)) {
        winner = { ...occupied };
        best = score;
      }
      return;
    }
    const id = pending[index],
      p = old(id);
    for (const start of starts) {
      if (start < p.start || (!later && start !== p.start)) continue;
      for (const teacher of [
        p.teacher,
        ...teachers.filter((t) => t !== p.teacher),
      ])
        for (const room of [p.room, ...rooms.filter((r) => r !== p.room)]) {
          if (--budget < 0) return;
          const q = { ...p, start, teacher, room };
          if (start + (q.duration ?? 60) > end) continue;
          if (issues(id, q, occupied, blocks, catalog).length) continue;
          occupied[id] = q;
          search(
            index + 1,
            later,
            missing,
            moved + Number(start !== p.start),
            edits + Number(room !== p.room) + Number(teacher !== p.teacher),
            delay + start - p.start,
          );
          delete occupied[id];
        }
    }
    search(index + 1, later, missing + 1, moved, edits, delay);
  }
  search(0, false);
  if (best[0] && mode === "later") search(0, true);
  const next: Day = {
    ...day,
    ...(!duplicate
      ? {
          reports: [
            ...(day.reports ?? day.blocks),
            ...add.filter(
              (a) =>
                !day.blocks.some(
                  (b) =>
                    a.resource === b.resource &&
                    b.from <= a.from &&
                    b.to >= a.to,
                ),
            ),
          ],
        }
      : {}),
    rows: { ...day.rows },
    blocks,
    revision: day.revision + Number(!duplicate),
  };
  const reasons: Preview["reasons"] = {},
    moves: Id[] = [];
  for (const id of affected) {
    const p = old(id),
      q = winner[id],
      l = lectures[ids.indexOf(id)];
    const cause = blocks
      .filter(
        (b) =>
          [p.teacher, p.room].includes(b.resource) &&
          b.from < p.start + (p.duration ?? 60) &&
          p.start < b.to,
      )
      .map((b) => label(b.resource))
      .join(" and ");
    const why = cause
      ? cause + " unavailable at " + period(p.start, p.duration) + ". "
      : "";
    if (q) {
      if (p.start !== q.start) moves.push(id);
      next.rows[id] = { placement: q };
      reasons[id] =
        why +
        q.teacher +
        ", " +
        label(q.room) +
        " and " +
        l.group +
        " are free from " +
        period(q.start, q.duration) +
        ".";
    } else {
      const available = teachers.some(
        (teacher) =>
          !issues(id, { ...p, teacher }, winner, blocks, catalog).some((s) =>
            s.startsWith("teacher"),
          ),
      );
      const resource = !available
        ? "teacher"
        : l.kind === "lab"
          ? "lab"
          : "classroom";
      const reason =
        budget <= 0
          ? "Search limit reached. Review this lecture manually."
          : why +
            (resource === "teacher" && catalog.qualifications
              ? "No eligible "
              : "No free ") +
            resource +
            " at " +
            period(p.start, p.duration) +
            ". " +
            (mode === "later"
              ? "No later combination covers this class without losing another lecture."
              : "Only the current time was checked.");
      reasons[id] = reason;
      next.rows[id] = { placement: null, last: p, reason };
    }
  }
  if (validate(next).length) throw Error("Invalid proposal");
  return {
    choices,
    base: day.revision,
    add,
    mode,
    next: structuredClone(next),
    affected,
    invalidated,
    moves,
    reasons,
    duplicate,
  };
}
