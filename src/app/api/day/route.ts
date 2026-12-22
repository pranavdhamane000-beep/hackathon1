import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createDay, loadDay, saveDay, MissingDay } from "../../../server/days";
import { initialDay } from "../../../lib/day";
import { apply } from "../../../lib/session";
import { notices } from "../../../lib/notices";
import { blockSchema } from "../../../lib/rules";
import { Preview } from "../../../lib/solve";
export const dynamic = "force-dynamic";
const key = "class_session";
const session = (req: NextRequest) =>
  z.uuid().safeParse(req.cookies.get(key)?.value).data;
function reply(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
const down = () =>
  reply(
    {
      error:
        "Could not confirm the saved timetable. Reload before making changes.",
    },
    503,
  );
export async function GET(req: NextRequest) {
  try {
    const id = session(req);
    if (id) {
      try {
        return reply(await loadDay(id));
      } catch (e) {
        if (!(e instanceof MissingDay)) throw e;
      }
    }
    const created = await createDay();
    const res = reply(initialDay());
    res.cookies.set(key, created, {
      httpOnly: true,
      secure: !!process.env.RENDER || req.nextUrl.protocol === "https:",
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 86400,
    });
    return res;
  } catch (e) {
    console.error("Load day failed", e instanceof Error ? e.name : "unknown");
    return down();
  }
}
const command = z.union([
  z.object({ action: z.literal("reset"), base: z.int().nonnegative() }),
  z.object({
    action: z.literal("apply"),
    approveMoves: z.boolean(),
    proposal: z.looseObject({
      base: z.int(),
      mode: z.enum(["same", "later"]),
      add: z.array(blockSchema).min(1).max(15),
    }),
  }),
]);
export async function POST(req: NextRequest) {
  const id = session(req);
  if (!id) return reply({}, 409);
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return reply({}, 415);
  const cmd = command.safeParse(await req.json().catch(() => null)).data;
  if (!cmd) return reply({}, 400);
  try {
    const day = await loadDay(id);
    if (
      (cmd.action === "reset" ? cmd.base : cmd.proposal.base) !== day.revision
    )
      return reply({}, 409);
    let next;
    try {
      next =
        cmd.action === "reset"
          ? { ...initialDay(), revision: day.revision + 1 }
          : apply(day, cmd.proposal as Preview, cmd.approveMoves);
    } catch {
      return reply({ error: "Review the proposal again." }, 400);
    }
    if (
      next.revision !== day.revision &&
      !(await saveDay(id, day.revision, next))
    )
      return reply({}, 409);
    return reply({
      day: next,
      notices: cmd.action === "reset" ? {} : notices(day, next),
    });
  } catch (e) {
    return e instanceof MissingDay ? reply({}, 409) : down();
  }
}
