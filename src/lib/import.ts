import Papa from "papaparse";
import { Catalog, Day, label } from "./day";
import { mergeBlocks, validate } from "./rules";
export const headers = [
  ["Time", "Class", "Subject", "Faculty", "Room", "Type"],
  ["Resource", "Free period", "Type"],
];
export function parseCsv(text: string, index: number) {
  const result = Papa.parse<string[]>(text.trim(), {
    skipEmptyLines: "greedy",
  });
  if (result.errors.length) throw Error(result.errors[0].message);
  const [head, ...rows] = result.data;
  const names = head?.map((x) => x.trim().toLowerCase()) ?? [];
  const fields = headers[index];
  if (
    !rows.length ||
    rows.length > 150 ||
    fields.slice(0, -1).some((f) => !names.includes(f.toLowerCase()))
  )
    throw Error("Use 1–150 rows with headers " + fields.join(", "));
  return rows.map((row, i) => {
    if (row.length !== head.length)
      throw Error("Check the column count on line " + (i + 2));
    return fields.map((f) => row[names.indexOf(f.toLowerCase())]?.trim() ?? "");
  });
}
function minutes(s: string) {
  const m = /^(\d{1,2})(?::([0-5]\d))?\s*(am|pm)?$/i.exec(s.trim());
  if (!m) return NaN;
  let h = Number(m[1]);
  if (h > 23 || (m[3] && (!h || h > 12))) return NaN;
  if (m[3]) h = (h % 12) + (m[3].toLowerCase() === "pm" ? 12 : 0);
  else if (h < 7 && h > 0 && !s.includes(":")) h += 12;
  return h * 60 + Number(m[2] || 0);
}
function span(value: string, where: string) {
  const parts = value.split(/\s*(?:-|–|—| to )\s*/i);
  const [from, to] = parts.map(minutes);
  if (parts.length !== 2 || !(from < to))
    throw Error(where + " · Enter a time range such as 09:00-10:30.");
  return { from, to };
}
export function importDay(rows: string[][], free: string[][]): Day {
  if (!rows.length || rows.length > 150 || free.length > 150)
    throw Error("Enter at least one lecture. Use up to 150 rows per table.");
  const c: Catalog = {
    lectures: [],
    windows: [],
    labs: [],
    teachers: [],
    rooms: [],
    starts: [],
  };
  const types = new Map<string, string>(),
    names = new Map<string, string>();
  function resource(name: string, type: string, where: string) {
    if (!["teacher", "lab", "classroom"].includes(type))
      throw Error(where + " · Check the resource type.");
    if (type !== "teacher") name = name.replace(/^room\s+(?=\d)/i, "");
    const key = name.toLowerCase();
    if (!name || name.length > 80)
      throw Error(where + " · Check resource name.");
    if (types.has(key)) {
      if (types.get(key) !== type)
        throw Error(where + " · Conflicting types for " + name);
      return names.get(key)!;
    }
    types.set(key, type);
    names.set(key, name);
    if (type === "teacher") c.teachers.push(name);
    else {
      c.rooms.push(name);
      if (type === "lab") c.labs.push(name);
    }
    return name;
  }
  const clean = (s: string) => s.trim().replace(/\s+/g, " ");
  for (const [i, row] of rows.entries()) {
    const where = "Lecture " + (i + 1);
    const [t, group, subject, faculty, r, type = ""] = row.map(clean);
    if (
      !group ||
      !subject ||
      !faculty ||
      !r ||
      row.some((x) => x.length > 80) ||
      group.toLowerCase() === "all classes"
    )
      throw Error(where + " · Fill in every field using up to 80 characters.");
    const { from, to } = span(t, where);
    const kind =
      type.toLowerCase() ||
      (/\blab(?:oratory)?\b/i.test(r) ? "lab" : "classroom");
    if (
      !["lab", "classroom"].includes(kind) ||
      (kind === "classroom" && /\blab(?:oratory)?\b/i.test(subject))
    )
      throw Error(where + " · A lab session needs a lab.");
    const teacher = resource(faculty, "teacher", where),
      room = resource(r, kind, where);
    for (const l of c.lectures) {
      const p = l.original;
      if (from < p.start + p.duration! && p.start < to) {
        const conflicts: string[] = [];
        if (p.teacher === teacher) conflicts.push(teacher);
        if (p.room === room) conflicts.push(label(room));
        if (group.toLowerCase() === l.group.toLowerCase())
          conflicts.push(group);
        if (conflicts.length) {
          const list =
            conflicts.length === 1
              ? conflicts[0]
              : conflicts.slice(0, -1).join(", ") + " and " + conflicts.at(-1);
          throw Error(
            where +
              " overlaps lecture " +
              (Number(l.id.slice(1)) + 1) +
              " · " +
              list +
              (conflicts.length === 1 ? " is" : " are") +
              " already booked.",
          );
        }
      }
    }
    c.lectures.push({
      id: "l" + i,
      group:
        c.lectures.find((l) => l.group.toLowerCase() === group.toLowerCase())
          ?.group ?? group,
      subject,
      kind: kind as "lab" | "classroom",
      original: { teacher, room, start: from, duration: to - from },
    });
    c.starts.push(from);
  }
  for (const [i, row] of free.entries()) {
    const where = "Availability " + (i + 1);
    const [name, t, type = ""] = row.map(clean);
    if (!name || !t) throw Error(where + " · Fill in resource and time.");
    const { from, to } = span(t, where);
    const key = name.replace(/^room\s+(?=\d)/i, "").toLowerCase();
    const kind =
      type.toLowerCase() ||
      types.get(key) ||
      (/^lab\b/.test(key)
        ? "lab"
        : /^room\s|^\d+$/i.test(name)
          ? "classroom"
          : "teacher");
    const id = resource(name, kind, where);
    if (
      c.lectures.some(
        ({ original: p }) =>
          (p.teacher === id || p.room === id) &&
          p.start < to &&
          from < p.start + p.duration!,
      )
    )
      throw Error(where + " · " + id + " is busy during that period.");
    c.windows.push({ resource: id, from, to });
    c.starts.push(from);
  }
  c.windows = mergeBlocks(c.windows);
  c.starts = [...new Set(c.starts)].sort((a, b) => a - b);
  const day: Day = {
    catalog: c,
    version: 1,
    blocks: [],
    revision: 0,
    rows: Object.fromEntries(
      c.lectures.map((l) => [l.id, { placement: l.original }]),
    ),
  };
  if (validate(day).length) throw Error("Check timetable data.");
  return day;
}
