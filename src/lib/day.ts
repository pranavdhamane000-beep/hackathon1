export const teachers = ["Joshi", "Deshmukh", "Kulkarni", "Patil"] as const;
export const rooms = ["301", "302", "303", "Lab 1", "Lab 2"] as const;
export const starts = [600, 660, 720] as const;
export const ids = ["a-dsa", "a-lab", "b-dsa", "b-math"] as const;
export type Id = string;
export type Teacher = string;
export type Room = string;
export type Start = number;
export type Placement = {
  duration?: number;
  start: Start;
  teacher: Teacher;
  room: Room;
};
export type Lecture = {
  id: Id;
  group: string;
  subject: string;
  kind: "lab" | "classroom";
  original: Placement;
};
export type Block = { resource: Teacher | Room; from: number; to: number };
export type Entry =
  | { placement: Placement }
  | { placement: null; last: Placement; reason: string };
export type Catalog = {
  qualifications?: string[][];
  lectures: Lecture[];
  windows: Block[];
  labs: string[];
  teachers: string[];
  rooms: string[];
  starts: number[];
};
export type Day = {
  catalog?: Catalog;
  version: 1;
  revision: number;
  blocks: Block[];
  reports?: Block[];
  rows: Record<Id, Entry>;
};
export const lectures: Lecture[] = [
  {
    id: "a-dsa",
    group: "SY-A",
    subject: "DSA",
    kind: "classroom",
    original: { start: 600, teacher: "Patil", room: "301" },
  },
  {
    id: "a-lab",
    group: "SY-A",
    subject: "DBMS Lab",
    kind: "lab",
    original: { start: 660, teacher: "Kulkarni", room: "Lab 2" },
  },
  {
    id: "b-dsa",
    group: "SY-B",
    subject: "DSA",
    kind: "classroom",
    original: { start: 660, teacher: "Patil", room: "302" },
  },
  {
    id: "b-math",
    group: "SY-B",
    subject: "Maths",
    kind: "classroom",
    original: { start: 720, teacher: "Joshi", room: "302" },
  },
];
export const windows: Block[] = [
  { resource: "Joshi", from: 600, to: 720 },
  { resource: "Deshmukh", from: 660, to: 780 },
  { resource: "Kulkarni", from: 720, to: 780 },
  { resource: "303", from: 600, to: 780 },
  { resource: "Lab 1", from: 720, to: 780 },
];
export function initialDay(): Day {
  return {
    version: 1,
    revision: 0,
    blocks: [],
    rows: Object.fromEntries(
      lectures.map((l) => [l.id, { placement: { ...l.original } }]),
    ) as Day["rows"],
  };
}
export const last = (e: Entry) => e.placement ?? e.last;
export const time = (m: number) =>
  (Math.floor(m / 60) % 12 || 12) +
  (m % 60 ? ":" + String(m % 60).padStart(2, "0") : "") +
  (m >= 720 ? " PM" : " AM");
export const period = (s: number, duration = 60) =>
  time(s) + " – " + time(s + duration);
export const label = (s: string) => (/^\d/.test(s) ? "Room " + s : s);
export const sample: Catalog = {
  lectures,
  windows,
  labs: ["Lab 1", "Lab 2"],
  teachers: [...teachers],
  rooms: [...rooms],
  starts: [...starts],
};
export function bounds(c: Catalog) {
  const from = Math.min(...c.starts),
    to = Math.max(
      ...c.lectures.map((l) => l.original.start + (l.original.duration ?? 60)),
      ...c.windows.map((w) => w.to),
    );
  return { from, to };
}
