import { workspace, summary, schema, transition } from "../../../lib/workspace";
import { NextRequest, NextResponse } from "next/server";
import { account, permitted } from "../../../server/auth";
import { loadWorkspace, saveDay, MissingDay } from "../../../server/days";

import { notices } from "../../../lib/notices";

export const dynamic = "force-dynamic";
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
export async function GET() {
  try {
    const u = await account();
    if (u?.role !== "admin" || !u.workspace_id) return reply({}, 403);
    const w = await loadWorkspace(u.workspace_id);
    return reply({ ...w.day, meta: summary(w) });
  } catch {
    return down();
  }
}
export async function POST(req: NextRequest) {
  const u = await account();
  if (!permitted(req) || u?.role !== "admin" || !u.workspace_id)
    return reply({}, 403);
  const id = u.workspace_id;
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return reply({}, 415);
  const body = await req.json().catch(() => null);
  const cmd = schema.safeParse(body).data;
  if (!cmd) return reply({ error: "Check your entries." }, 400);
  try {
    const w = await loadWorkspace(id);
    const { day } = w;
    if (
      (cmd.action === "apply" ? cmd.proposal.base : body.base) !== day.revision
    )
      return reply({}, 409);
    let result;
    try {
      result = transition(w, cmd);
    } catch (e) {
      return reply(
        { error: e instanceof Error ? e.message : "Invalid change." },
        400,
      );
    }
    const next = result.day;
    if (
      next.revision !== day.revision &&
      !(await saveDay(id, day.revision, next, result.book))
    )
      return reply({}, 409);
    const meta = summary(result);
    const drafts = ["apply", "manual", "remove"].includes(cmd.action)
      ? notices(day, next)
      : {};
    return reply({
      day: { ...next, meta },
      notices: Object.fromEntries(
        Object.entries(drafts).map(([k, v]) => [
          k,
          v?.replace(" · Today\n", " · " + meta.date + "\n"),
        ]),
      ),
    });
  } catch (e) {
    return e instanceof MissingDay ? reply({}, 409) : down();
  }
}
