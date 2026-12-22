import { z } from "zod";
import { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { createDay, query } from "../../../server/days";
import {
  cookieName,
  digest,
  token,
  passwordKey,
  validCode,
  json,
  permitted,
} from "../../../server/auth";
const fields = z.object({
  action: z.enum(["register", "login"]),
  email: z.string().trim().toLowerCase().max(254).email(),
  password: z.string().min(8).max(128),
  role: z.enum(["admin", "student"]).default("student"),
  name: z.string().trim().max(70).optional(),
  code: z.string().max(128).optional(),
});
const attempts = new Map<string, { count: number; until: number }>();
function limited(email: string) {
  const now = Date.now();
  for (const [key, record] of attempts)
    if (record.until < now) attempts.delete(key);
  const record = attempts.get(email) ?? { count: 0, until: now + 60000 };
  attempts.set(email, record);
  return ++record.count > 8;
}
export async function POST(req: NextRequest) {
  if (!permitted(req)) return json({}, 403);
  const data = await req.json().catch(() => null);
  const jar = await cookies();
  const old = jar.get(cookieName)?.value;
  try {
    if (data?.action === "logout") {
      if (old)
        await query("DELETE FROM cr_sessions WHERE token_hash=$1", [
          digest(old),
        ]);
      jar.delete(cookieName);
      return json({ url: "/login" });
    }
    const input = fields.safeParse(data).data;
    if (!input)
      return json(
        { error: "Enter a valid email and a password of 8–128 characters." },
        400,
      );
    const { action, email, password, role, name, code } = input;
    if (limited(email))
      return json({ error: "Too many attempts. Please wait a minute." }, 429);
    let id: string, access: string;
    if (action === "register") {
      if (!name) return json({ error: "Enter your full name." }, 400);
      if (role === "admin" && !validCode(code?.trim() ?? ""))
        return json({ error: "The administrator code is incorrect." }, 403);
      const salt = token();
      const hash =
        salt + ":" + (await passwordKey(password, salt)).toString("hex");
      let workspace = null;
      if (role === "admin") {
        if (
          (await query("SELECT 1 FROM cr_accounts WHERE role='admin'")).length
        )
          return json(
            {
              error:
                "The college administrator already exists. Please sign in.",
            },
            409,
          );
        const legacy = z.uuid().safeParse(jar.get("class_session")?.value).data;
        workspace =
          legacy &&
          (await query("SELECT 1 FROM demo_days WHERE session_id=$1", [legacy]))
            .length
            ? legacy
            : await createDay();
      }
      id = randomUUID();
      access = role;
      await query(
        "INSERT INTO cr_accounts(id,email,display_name,password_hash,role,workspace_id) VALUES($1,$2,$3,$4,$5,$6)",
        [id, email, name, hash, access, workspace],
      );
    } else {
      const [row] = await query(
        "SELECT id,role,password_hash FROM cr_accounts WHERE email=$1",
        [email],
      );
      const [salt, stored] = String(
        row?.password_hash ?? token() + ":" + "0".repeat(128),
      ).split(":");
      const key = await passwordKey(password, salt);
      if (!row || !timingSafeEqual(key, Buffer.from(stored, "hex")))
        return json({ error: "Email or password is incorrect." }, 401);
      id = String(row.id);
      access = String(row.role);
    }
    const raw = token();
    await query(
      "INSERT INTO cr_sessions(token_hash,account_id,expires_at) VALUES($1,$2,now()+interval '7 days')",
      [digest(raw), id],
    );
    if (old)
      await query("DELETE FROM cr_sessions WHERE token_hash=$1", [digest(old)]);
    jar.set(cookieName, raw, {
      path: "/",
      maxAge: 604800,
      httpOnly: true,
      sameSite: "lax",
      secure: !!process.env.RENDER || req.nextUrl.protocol === "https:",
    });
    attempts.delete(email);
    return json({ url: access === "admin" ? "/dashboard" : "/student" });
  } catch (e) {
    return (e as { code?: string }).code === "23505"
      ? json({ error: "Account already registered. Sign in instead." }, 409)
      : json(
          { error: "Unable to access accounts right now. Please retry." },
          503,
        );
  }
}
