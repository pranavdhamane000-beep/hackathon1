import { z } from "zod";
import { Day, sample, time, label, last } from "./day";
import { apply } from "./session";
import { Preview } from "./solve";
import { blockSchema, validate } from "./rules";
import { manual, qualify, restore } from "./choices";
import { importDay } from "./import";
import { caption, dateToday, formatSlot } from "./dates";
type Log = { at: string; title: string; detail: string[] };
type Sheet = {
  name: string;
  date: string;
  past: Day[];
  future: Day[];
  log: Log[];
  stored?: Day;
};
export type Book = { index: number; sheets: Sheet[] };
export type Workspace = { day: Day; book: Book };
const sheet = (name: string, date: string): Sheet => ({
  name,
  date,
  past: [],
  future: [],
  log: [],
});
export const workspace = (day: Day, book?: Book): Workspace => ({
  day,
  book: book ?? { index: 0, sheets: [sheet("Main timetable", dateToday())] },
});
export function summary({ book }: Workspace) {
  const s = book.sheets[book.index];
  return {
    index: book.index,
    name: s.name,
    date: s.date,
    undo: !!s.past.length,
    redo: !!s.future.length,
    log: s.log,
    sheets: book.sheets.map(({ name, date }) => ({ name, date })),
  };
}
export type Meta = ReturnType<typeof summary>;
const table = z.array(z.array(z.string().max(80)).max(6)).max(150);
const slot = z.strictObject({
  teacher: z.string(),
  room: z.string(),
  start: z.int(),
  duration: z.int().optional(),
});
const name = z.string().trim().min(1).max(50);
export const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("import"), rows: table, free: table }),
  z.object({
    action: z.literal("apply"),
    approveMoves: z.boolean(),
    proposal: z.looseObject({
      base: z.int(),
      mode: z.enum(["same", "later"]),
      add: z.array(blockSchema).min(1).max(15),
      choices: z.record(z.string(), slot).default({}),
    }),
  }),
  z.object({ action: z.literal("manual"), id: z.string(), placement: slot }),
  z.object({
    action: z.literal("subjects"),
    selection: z
      .array(z.tuple([z.string(), z.string()]))
      .max(5000)
      .nullable(),
  }),
  z.object({ action: z.literal("remove"), index: z.int().nonnegative() }),
  z.object({ action: z.literal("undo") }),
  z.object({ action: z.literal("redo") }),
  z.object({ action: z.literal("copy"), name, date: z.iso.date() }),
  z.object({ action: z.literal("rename"), name }),
  z.object({ action: z.literal("switch"), index: z.int().nonnegative() }),
]);
export type Command = z.input<typeof schema>;
export function transition(state: Workspace, command: Command): Workspace {
  const cmd = schema.parse(command),
    { day } = state;
  const book = { index: state.book.index, sheets: state.book.sheets.slice() };
  const active = book.sheets[book.index];
  const s = (book.sheets[book.index] = { ...active });
  let title = "",
    next = day;
  const detail: string[] = [];
  const event = (b: Day["blocks"][number]) =>
    label(b.resource) + " · " + time(b.from) + " – " + time(b.to);
  const revision = day.revision + 1;
  if (cmd.action === "switch" || cmd.action === "copy") {
    s.stored = day;
    if (cmd.action === "switch") {
      const target = book.sheets[cmd.index];
      if (!target?.stored || cmd.index === book.index)
        throw Error("Choose another saved date.");
      next = target.stored;
      book.index = cmd.index;
      book.sheets[cmd.index] = { ...target, stored: undefined };
    } else {
      if (
        book.sheets.some(
          (x) =>
            x.date === cmd.date &&
            x.name.toLowerCase() === cmd.name.toLowerCase(),
        )
      )
        throw Error("This date is already saved. Open it from the week bar.");
      const copy = sheet(cmd.name, cmd.date);
      copy.log = [
        {
          title: "Copied original lectures",
          detail: [s.name + " · " + caption(s.date)],
          at: new Date().toISOString(),
        },
      ];
      book.index = book.sheets.push(copy) - 1;
      next = {
        ...day,
        blocks: [],
        reports: [],
        rows: Object.fromEntries(
          (day.catalog ?? sample).lectures.map((l) => [
            l.id,
            { placement: l.original },
          ]),
        ),
      };
    }
    return { book, day: { ...next, revision } };
  }
  switch (cmd.action) {
    case "rename": {
      if (
        book.sheets.some(
          (x) =>
            x.name !== s.name &&
            x.name.toLowerCase() === cmd.name.toLowerCase(),
        )
      )
        throw Error("Schedule name already exists.");
      book.sheets = book.sheets.map((x) =>
        x.name === s.name ? { ...x, name: cmd.name } : x,
      );
      return { book, day: { ...day, revision } };
    }
    case "undo":
    case "redo": {
      const undo = cmd.action === "undo";
      const stack = undo ? s.past : s.future;
      if (!stack.length) throw Error("Nothing to " + cmd.action);
      next = stack[stack.length - 1];
      s.past = undo ? s.past.slice(0, -1) : [...s.past, day];
      s.future = undo ? [...s.future, day] : s.future.slice(0, -1);
      title = undo ? "Undo" : "Redo";
      break;
    }
    case "import":
      next = importDay(cmd.rows, cmd.free);
      title = "Imported " + cmd.rows.length + " lectures";
      break;
    case "manual":
      next = manual(day, cmd.id, cmd.placement);
      title = "Manual assignment";
      break;
    case "remove":
      next = restore(day, cmd.index);
      title = "Removed disruption";
      detail.push(event((day.reports ?? day.blocks)[cmd.index]));
      break;
    case "subjects":
      next = qualify(day, cmd.selection);
      title = cmd.selection
        ? "Updated subject eligibility"
        : "Disabled subject matching";
      break;
    case "apply":
      next = apply(day, cmd.proposal as Preview, cmd.approveMoves);
      if (next.revision === day.revision) return state;
      title = "Reported disruption";
      detail.push(...cmd.proposal.add.map(event));
      break;
  }
  if (cmd.action !== "undo" && cmd.action !== "redo") {
    s.past = [...s.past, day].slice(-20);
    s.future = [];
  }
  if (validate(next).length) throw Error("Schedule failed validation.");
  for (const l of (next.catalog ?? sample).lectures) {
    const before = day.rows[l.id],
      after = next.rows[l.id];
    if (!before || cmd.action === "import") continue;
    const a = before.placement ? formatSlot(last(before)) : "Unresolved",
      b = after.placement ? formatSlot(last(after)) : "Unresolved";
    if (a !== b) detail.push(l.group + " " + l.subject + ": " + a + " → " + b);
  }
  s.log = [{ title, detail, at: new Date().toISOString() }, ...s.log].slice(
    0,
    100,
  );
  return { day: { ...next, revision }, book };
}
