import { workspace, Book } from "../lib/workspace";
import { readFile, mkdir } from "node:fs/promises";
import pg from "pg";
import { Day, initialDay } from "../lib/day";
import { validate } from "../lib/rules";
const testing = process.env.NODE_ENV === "test";
const url = testing ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL;
type Query = (
  sql: string,
  args?: unknown[],
) => Promise<{ rows: Record<string, unknown>[] }>;
const globalDb = globalThis as typeof globalThis & {
  classDb?: Promise<Query>;
  remoteDb?: Promise<Query>;
};
const schema = () => readFile("db/001_days.sql", "utf8");
async function connect(): Promise<Query> {
  if (url) {
    if (testing && url === process.env.DATABASE_URL)
      throw Error("Use an isolated test database");
    const pool = new pg.Pool({
      connectionString: url,
      max: 4,
      connectionTimeoutMillis: 5000,
    });
    pool.on("error", () => console.error("Database connection interrupted"));
    return (q, args) => pool.query(q, args);
  }
  if (process.env.RENDER) throw Error("Configure DATABASE_URL");
  const { PGlite } = await import("@electric-sql/pglite");
  if (!testing) await mkdir(".local", { recursive: true });
  const db = new PGlite(testing ? "memory://" : ".local/pg");
  await db.exec(await schema());
  await db.exec(await readFile("db/002_accounts.sql", "utf8"));
  return (q, args) => db.query<Record<string, unknown>>(q, args);
}
export async function query(sql: string, args?: unknown[]) {
  const key = url ? "remoteDb" : "classDb";
  const run = await (globalDb[key] ??= connect().catch((e) => {
    delete globalDb[key];
    throw e;
  }));
  return (await run(sql, args)).rows;
}
export async function migrate() {
  await query(await schema());
}
const snapshot = (day: Day, book?: Book) =>
  JSON.stringify({ ...day, revision: undefined, book });
export async function createDay() {
  const id = crypto.randomUUID();
  await query(
    "INSERT INTO demo_days(session_id,revision,snapshot) VALUES($1,0,$2)",
    [id, snapshot(initialDay(), workspace(initialDay()).book)],
  );
  return id;
}
export async function collegeWorkspace(): Promise<string> {
  const [existing] = await query(
    "SELECT workspace_id FROM cr_accounts WHERE role='admin' ORDER BY created_at, id LIMIT 1",
  );
  if (existing) return String(existing.workspace_id);

  // Concurrent first registrations must agree on one workspace even on a new database.
  const id = "2a37f1dc-8ebe-429e-8938-f68d8755ad18";
  const day = initialDay();
  await query(
    "INSERT INTO demo_days(session_id,revision,snapshot) VALUES($1,0,$2) ON CONFLICT(session_id) DO NOTHING",
    [id, snapshot(day, workspace(day).book)],
  );
  return id;
}
export class MissingDay extends Error {}
export async function loadDay(id: string): Promise<Day> {
  return (await loadWorkspace(id)).day;
}
export async function loadWorkspace(id: string) {
  const [row] = await query(
    "SELECT revision,snapshot FROM demo_days WHERE session_id=$1",
    [id],
  );
  if (!row) throw new MissingDay();
  const { book, ...data } = row.snapshot as Day & { book?: Book };
  const day = { ...data, revision: Number(row.revision) };
  if (validate(day).length) throw Error("Invalid saved day");
  return workspace(day, book);
}
export async function saveDay(
  id: string,
  base: number,
  next: Day,
  book?: Book,
) {
  if (validate(next).length || next.revision !== base + 1)
    throw Error("Invalid save");
  return (
    (
      await query(
        "UPDATE demo_days SET snapshot=$1,revision=revision+1,updated_at=now() WHERE session_id=$2 AND revision=$3 RETURNING revision",
        [snapshot(next, book), id, base],
      )
    ).length === 1
  );
}
