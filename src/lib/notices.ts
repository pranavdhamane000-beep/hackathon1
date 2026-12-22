import { Day, Lecture, lectures, last, period, label } from "./day";
import { changed } from "./solve";
export function notices(before: Day, after: Day) {
  const drafts: Partial<Record<Lecture["group"], string>> = {};
  for (const { id, group, subject } of lectures) {
    const old = last(before.rows[id]),
      p = after.rows[id].placement;
    if (!p || (!changed(old, p) && before.rows[id].placement)) continue;
    const move =
      old.start !== p.start ? "moved from " + period(old.start) + " to " : "";
    drafts[group] =
      (drafts[group] ?? group + " · Today\n") +
      subject +
      " " +
      move +
      period(p.start) +
      " with " +
      p.teacher +
      " in " +
      label(p.room) +
      ".\n";
  }
  return drafts;
}
