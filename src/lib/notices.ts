import { Day, Lecture, lectures, last, period, label } from "./day";
import { caption } from "./dates";
import { changed } from "./solve";
export function notices(before: Day, after: Day) {
  const drafts: Partial<Record<Lecture["group"], string>> = Object.create(null);
  for (const { id, group, subject } of after.catalog?.lectures ?? lectures) {
    const old = last(before.rows[id]),
      p = after.rows[id].placement;
    if (!p || (!changed(old, p) && before.rows[id].placement)) continue;
    const move =
      old.start !== p.start
        ? "moved from " + period(old.start, old.duration) + " to "
        : "";
    drafts[group] =
      (drafts[group] ?? group + " · Today\n") +
      subject +
      " " +
      move +
      period(p.start, p.duration) +
      " with " +
      p.teacher +
      " in " +
      label(p.room) +
      ".\n";
  }
  return drafts;
}
export function activeNotices(day: Day, date?: string): Record<string, string> {
  const catalog = day.catalog?.lectures ?? lectures;
  const baseline: Day = {
    ...day,
    blocks: [],
    reports: [],
    rows: Object.fromEntries(
      catalog.map((l) => [l.id, { placement: l.original }]),
    ),
  };
  const drafts = notices(baseline, day);
  const heading = date ? " · " + caption(date) + "\n" : " · Today\n";
  return Object.fromEntries(
    Object.entries(drafts).flatMap(([k, v]) =>
      v ? [[k, v.replace(" · Today\n", heading)]] : [],
    ),
  );
}
