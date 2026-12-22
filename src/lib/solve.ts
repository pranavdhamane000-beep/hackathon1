import {
  Block,
  Day,
  Id,
  Placement,
  ids,
  last,
  lectures,
  rooms,
  teachers,
  starts,
  label,
  period,
} from "./day";
import { Occupied, issues, mergeBlocks, validate } from "./rules";
export type Preview = {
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
): Preview {
  const blocks = mergeBlocks([...day.blocks, ...add]);
  const duplicate = JSON.stringify(blocks) === JSON.stringify(day.blocks);
  const old = (id: Id) => last(day.rows[id]);
  const affected = duplicate
    ? []
    : ids.filter(
        (id) =>
          !day.rows[id].placement || issues(id, old(id), {}, blocks).length,
      );
  const invalidated = affected.filter(
    (id) =>
      day.rows[id].placement &&
      changed(old(id), lectures[ids.indexOf(id)].original),
  );
  const fixed: Occupied = {};
  for (const id of ids)
    if (!affected.includes(id) && day.rows[id].placement) fixed[id] = old(id);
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
    if (missing > best[0]) return;
    if (index === affected.length) {
      const score = [
        missing,
        moved,
        edits,
        delay,
        ...affected.map((id) => (occupied[id] ? 0 : 1)),
      ];
      if (better(score, best)) {
        winner = { ...occupied };
        best = score;
      }
      return;
    }
    const id = affected[index],
      p = old(id);
    for (const start of starts) {
      if (start < p.start || (!later && start !== p.start)) continue;
      for (const teacher of teachers)
        for (const room of rooms) {
          const q = { start, teacher, room };
          if (issues(id, q, occupied, blocks).length) continue;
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
          b.from < p.start + 60 &&
          p.start < b.to,
      )
      .map((b) => label(b.resource))
      .join(" and ");
    const why = cause
      ? cause + " unavailable at " + period(p.start) + ". "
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
        period(q.start) +
        ".";
    } else {
      const available = teachers.some(
        (teacher) =>
          !issues(id, { ...p, teacher }, winner, blocks).some((s) =>
            s.startsWith("teacher"),
          ),
      );
      const resource = !available
        ? "teacher"
        : l.kind === "lab"
          ? "lab"
          : "classroom";
      const reason =
        why +
        "No free " +
        resource +
        " at " +
        period(p.start) +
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
