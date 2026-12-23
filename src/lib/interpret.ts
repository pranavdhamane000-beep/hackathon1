import { z } from "zod";
import { Block, Catalog, bounds, rooms, teachers } from "./day";
import { blockSchema, mergeBlocks } from "./rules";
export type Interpretation = (
  { kind: "ready"; blocks: Block[] } | { kind: "clarify"; question: string }
) & { source: "ai" | "limited" };
function parser(c?: Catalog) {
  const { from: start, to: end } = c ? bounds(c) : { from: 600, to: 780 };
  const resources = c ? [...c.teachers, ...c.rooms] : [...teachers, ...rooms];
  const normalize = (s: string) =>
    s.toLowerCase().replaceAll("’", "'").replace(/\s+/g, " ").trim();
  const identify = (s: string) =>
    resources.find(
      (r) =>
        r.toLowerCase() === normalize(s) ||
        r.toLowerCase() ===
          normalize(s)
            .replace(/^room\s*/, "")
            .replace(/^lab\s*/, "lab "),
    );
  const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const mentions = (s: string) =>
    c
      ? resources.filter((name) =>
          new RegExp(
            "(?<![\\p{L}\\d])" +
              escapeRe(name.toLowerCase()) +
              "(?![\\p{L}\\d])",
            "u",
          ).test(s),
        )
      : [
          ...s.matchAll(
            /\b(?:patil|joshi|deshmukh|kulkarni|(?:room\s*)?\d{3}|lab\s*\d+)\b/g,
          ),
        ].map((m) => identify(m[0]));
  const ask = (
    question: string,
    source: "ai" | "limited" = "limited",
  ): Interpretation => ({ kind: "clarify", question, source });
  const unclear = c
    ? "Use an exact teacher or room name and a time, such as “" +
      c.teachers[0] +
      " is absent today”."
    : "Please include a known teacher or room, what happened and the time. For example, “Joshi is absent from 11 to 12”.";
  function minute(t: string) {
    if (t === "noon") return 720;
    const m = /^(\d{1,2})(?::([0-5]\d))?\s*(am|pm)?$/.exec(t);
    if (!m) return NaN;
    const n = Number(m[1]);
    if (n > 23 || n < 0 || (m[3] && n > 12)) return NaN;
    return (
      (m[3]
        ? (n % 12) + (m[3] === "pm" ? 12 : 0)
        : n >= 1 && n < 7 && !t.includes(":")
          ? n + 12
          : n) *
        60 +
      Number(m[2] || 0)
    );
  }
  function interval(raw: string) {
    const s = raw.trim().replace(/[.!]$/, "").trim();
    const range =
      /^(?:from |between )?(.+?)\s*(?:-|–| to | until | and )\s*(.+)$/.exec(s);
    if (range) return { from: minute(range[1]), to: minute(range[2]) };
    if (/^(today|all day|the whole day)$/.test(s))
      return { from: start, to: end };
    const single = /^(after|post|from|until|till|before|at) (.+)$/.exec(s);
    if (!single) return null;
    const n = minute(single[2]);
    if (/until|till|before/.test(single[1])) return { from: start, to: n };
    return { from: n, to: single[1] === "at" ? n + 60 : end };
  }
  function limited(s: string): Interpretation {
    const blocks: Block[] = [];
    const resourceNames = c
      ? [...resources]
          .sort((a, b) => b.length - a.length)
          .map((r) => escapeRe(r.toLowerCase()))
          .join("|") + "|lab\\s*\\d+|room\\s*\\d+"
      : "patil|joshi|deshmukh|kulkarni|lab\\s*\\d+|room\\s*\\d+";
    const splitter = new RegExp(
      `(?:\\s*(?:;|, and| and |,)\\s*)(?=(?:${resourceNames}) (?:is |has |won't |will |pcs |computers |unavailable |absent |closed |down ))`,
    );
    for (const part of s.split(splitter)) {
      const m =
        /^(.+?)\s+(?:(?:is|are|has|will be|will|has a|is on|on)\s+)?(?:on leave|leave|absent|sick|not available|not working|unavailable|out|away|closed|down|won't be there|won't come|won't be available|meeting|broken|offline|busy)\s+(.+)$/.exec(
          part.trim(),
        );
      if (!m) return ask(unclear);
      const span = interval(m[2]);
      if (!span)
        return ask(
          "Which period is affected today? Include the name and a time within the timetable.",
        );
      for (const name of m[1].split(/, ?(?:and )?| and /)) {
        const trimmed = name.trim();
        const resource =
          identify(trimmed) ??
          identify(
            trimmed
              .replace(/^(prof\.?|dr\.?|mr\.?|ms\.?) /, "")
              .replace(/ (sir|ma'am|madam|pcs|computers)$/, ""),
          );
        const b = blockSchema.safeParse({ resource, ...span });
        if (!b.success || b.data.from >= end || b.data.to <= start)
          return ask(unclear);
        blocks.push(b.data);
      }
    }
    return { kind: "ready", blocks: mergeBlocks(blocks), source: "limited" };
  }
  const response = z.union([
    z.object({ question: z.string().min(1).max(240) }),
    z.object({
      items: z
        .array(
          z.object({
            mention: z.string().min(1),
            when: z.string().min(1),
            resource: z.string(),
            from: z.number(),
            to: z.number(),
          }),
        )
        .min(1)
        .max(15),
    }),
  ]);
  return async function interpret(
    text: string,
    extract: (text: string) => Promise<unknown>,
  ): Promise<Interpretation> {
    const s = normalize(text);
    if (
      /\b(tomorrow|yesterday|next|might|maybe|possibly|not absent|no longer|present|available again|cancel|actually|restore|ignore|instead)\b|\?$/.test(
        s,
      )
    )
      return ask(
        "Can you confirm who or what is unavailable today and for which period?",
      );
    const names = mentions(s);
    if (!names.length || names.includes(undefined)) return ask(unclear);
    let value;
    try {
      value = await extract(text);
    } catch {
      return limited(s);
    }
    const parsed = response.safeParse(value);
    if (!parsed.success) return limited(s);
    if ("question" in parsed.data) return ask(parsed.data.question, "ai");
    const blocks: Block[] = [];
    for (const item of parsed.data.items) {
      const { resource, from, to } = item;
      const b = blockSchema.safeParse({ resource, from, to });
      const quote = normalize(item.when),
        span = interval(quote);
      if (
        !b.success ||
        from >= end ||
        to <= start ||
        identify(item.mention) !== resource ||
        !s.includes(normalize(item.mention)) ||
        !s.includes(quote) ||
        /[:\d]/.test(s[s.indexOf(quote) + quote.length] ?? "") ||
        !span ||
        from !== span.from ||
        to !== span.to
      )
        return ask(unclear, "ai");
      blocks.push(b.data);
    }
    if (names.some((name) => !blocks.some((b) => b.resource === name)))
      return ask(unclear, "ai");
    const merged = mergeBlocks(blocks);
    const local = limited(s);
    if (local.kind === "ready") {
      if (JSON.stringify(merged) !== JSON.stringify(local.blocks))
        return ask(unclear, "ai");
    } else if (names.length > 1 || /[,;]|\b(?:and|also|but|plus)\b/.test(s)) {
      return ask(
        "Please report each disruption separately with its own time.",
        "ai",
      );
    }
    return { kind: "ready", blocks: merged, source: "ai" };
  };
}
export function interpret(
  text: string,
  extract: (s: string) => Promise<unknown>,
  catalog?: Catalog,
) {
  return parser(catalog)(text, extract);
}
