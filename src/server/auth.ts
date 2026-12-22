import { judgingCode } from "../lib/registration";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { query } from "./days";
export const cookieName = "cr_login";
export type Account = {
  id: string;
  display_name: string;
  role: "student" | "admin";
  workspace_id: string | null;
  class_name: string | null;
};
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export const token = () => randomBytes(32).toString("hex");
export async function account() {
  const raw = (await cookies()).get(cookieName)?.value;
  if (!raw) return null;
  const [row] = await query(
    "SELECT a.id,a.display_name,a.role,a.workspace_id,a.class_name FROM cr_sessions s JOIN cr_accounts a ON s.account_id=a.id WHERE s.token_hash=$1 AND s.expires_at>now()",
    [digest(raw)],
  );
  return row as Account | undefined;
}
export async function authorize(role: Account["role"]) {
  const user = await account();
  if (!user) redirect("/login");
  if (user.role !== role)
    redirect(user.role === "admin" ? "/dashboard" : "/student");
  return user;
}
export function passwordKey(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key)),
    ),
  );
}
export function validCode(code: string) {
  if (process.env.DISABLE_PUBLIC_ADMIN_CODE !== "true")
    return code === judgingCode;
  const secret = process.env.ADMIN_REGISTRATION_CODE;
  return (
    !!secret &&
    timingSafeEqual(Buffer.from(digest(secret)), Buffer.from(digest(code)))
  );
}
export function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
export function permitted(req: Request) {
  return (
    req.headers.get("content-type")?.startsWith("application/json") &&
    req.headers.get("sec-fetch-site") !== "cross-site"
  );
}
