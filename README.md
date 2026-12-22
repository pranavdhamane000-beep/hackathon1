# ClassRescue

Start locally with Node 24 using `npm ci` and `npm run dev -- --hostname 127.0.0.1 --port 3100`. Set server variables in ignored `.env.local`. With a new PostgreSQL database, run `node --env-file=.env.local scripts/migrate.mjs` before signing in.

## College access

Open http://127.0.0.1:3100/login and choose Create account. During judging, the public code aaa111 lets any visitor register as an admin. All admins edit and publish the same college timetable, including the first admin's existing records. Set DISABLE_PUBLIC_ADMIN_CODE=true and configure a private ADMIN_REGISTRATION_CODE to stop public admin registration. Existing admin accounts retain access. Subsequent logins use email and password only. There is no email verification or password recovery. Student registration is open. Use only schedules suitable for sharing with any registered student.

Use Publish to students after editing each timetable and date. Students choose a class and see the last published version. Student access excludes drafts and editing. Sessions last seven days. Previous automated browser scenarios assume anonymous admin access and need authentication fixtures before reuse.

## Future Render deployment

Only after approval, connect the app repository as a Node web service. Create or select Render Postgres in the same workspace and region. Set its internal DATABASE_URL and ADMIN_REGISTRATION_CODE, GROQ_API_KEY and GROQ_MODEL on the server. Build with `npm ci && npm run build`. Start with `npm run db:migrate && exec ./node_modules/.bin/next start -H 0.0.0.0 -p "$PORT"`. Check /api/health and /api/day. Verify a real Groq report and session persistence across a restart. No hosted verification yet. Before opening to public traffic add usage limits for the model endpoint and expiry cleanup for demo sessions.
