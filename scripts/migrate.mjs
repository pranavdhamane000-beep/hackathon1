import { readFile } from "node:fs/promises";
import pg from "pg";
if (!process.env.DATABASE_URL)
  throw Error("DATABASE_URL is required for migration");
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
try {
  await pool.query(await readFile("db/001_days.sql", "utf8"));
  await pool.query(await readFile("db/002_accounts.sql", "utf8"));
  console.log("Timetable schema ready");
} finally {
  await pool.end();
}
