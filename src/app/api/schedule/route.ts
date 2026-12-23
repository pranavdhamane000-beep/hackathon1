import { account, isDemoAccount, json, permitted } from "../../../server/auth";
import { loadWorkspace, query } from "../../../server/days";
import { sample, last, label, period } from "../../../lib/day";
import { summary } from "../../../lib/workspace";
import { changed } from "../../../lib/solve";
export async function GET() {
  const user = await account();
  if (user?.role !== "student") return json({}, 403);
  const classes = (
    await query(
      "SELECT DISTINCT class_name FROM cr_publications ORDER BY class_name",
    )
  ).map((r) => r.class_name);
  const schedules = user.class_name
    ? await query(
        "SELECT schedule_name as name,to_char(class_date,'YYYY-MM-DD') as date,lectures FROM cr_publications WHERE class_name=$1 ORDER BY class_date,schedule_name",
        [user.class_name],
      )
    : [];
  return json({
    name: user.display_name,
    group: user.class_name,
    classes,
    schedules,
  });
}
export async function POST(req: Request) {
  if (!permitted(req)) return json({}, 403);
  const user = await account();
  if (!user) return json({}, 401);
  const body = await req.json().catch(() => null);
  if (user.role === "student") {
    if (body?.action !== "choose" || typeof body.group !== "string")
      return json({}, 403);
    const rows = await query(
      "UPDATE cr_accounts SET class_name=$1 WHERE id=$2 AND EXISTS(SELECT 1 FROM cr_publications WHERE class_name=$1) RETURNING id",
      [body.group, user.id],
    );
    return rows.length ? json({ ok: true }) : json({}, 400);
  }
  if (body?.action !== "publish" || !user.workspace_id) return json({}, 403);
  const w = await loadWorkspace(user.workspace_id);
  if (w.day.revision !== body.base)
    return json({ error: "Schedule changed. Refresh before publishing." }, 409);
  if (isDemoAccount(user))
    return json({ ok: true, demo: true });
  const { name, date } = summary(w);
  const catalog = w.day.catalog ?? sample;
  const groups = Array.from(new Set(catalog.lectures.map((l) => l.group))).map(
    (group) => ({
      group,
      rows: catalog.lectures
        .filter((l) => l.group === group)
        .sort(
          (a, b) => last(w.day.rows[a.id]).start - last(w.day.rows[b.id]).start,
        )
        .map((l) => {
          const e = w.day.rows[l.id],
            p = last(e);
          return {
            subject: l.subject,
            time: period(p.start, p.duration),
            teacher: e.placement ? p.teacher : null,
            room: e.placement ? label(p.room) : null,
            updated: !!e.placement && changed(l.original, p),
          };
        }),
    }),
  );
  const published = await query(
    `WITH current_day AS (SELECT 1 FROM demo_days WHERE session_id=$4 AND revision=$5 FOR UPDATE),
 incoming AS (SELECT item->>'group' AS group_name,item->'rows' AS items FROM jsonb_array_elements($3::jsonb) item,current_day),
 removed AS (DELETE FROM cr_publications WHERE schedule_name=$1 AND class_date=$2 AND EXISTS (SELECT 1 FROM current_day) AND class_name NOT IN (SELECT group_name FROM incoming))
 INSERT INTO cr_publications(schedule_name,class_date,class_name,lectures)
 SELECT $1,$2,group_name,items FROM incoming
 ON CONFLICT(schedule_name,class_date,class_name) DO UPDATE SET lectures=EXCLUDED.lectures,published_at=now() RETURNING class_name`,
    [name, date, JSON.stringify(groups), user.workspace_id, body.base],
  );
  return published.length
    ? json({ ok: true })
    : json({ error: "Refresh the timetable before publishing." }, 409);
}
