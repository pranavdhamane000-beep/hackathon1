# ClassRescue

Run `npm ci` then `npm run dev -- --hostname 127.0.0.1 --port 3100` using Node 24. Open http://127.0.0.1:3100/dashboard. This is a simulated day, 10 AM to 1 PM. Reset restores the four original lectures in this browser. Faculty availability does not guarantee subject expertise.

## Local review

Without credentials the app uses embedded PostgreSQL in .local/pg and a limited rules parser. Try “Patil sir is on leave after 11”, then “Joshi is unavailable from 11 to 12”, then “Lab 2 PCs are down today”. Check the new teacher before applying and the noon lab before approving. Use the same browser to retain the session.

For optional live AI, copy .env.example to .env.local, set GROQ_API_KEY privately and restart. The server uses [Groq’s compatible endpoint](https://console.groq.com/docs/openai). Reports are sent to Groq when configured. Keep API keys and connection strings out of Git. For external Postgres use a separate TLS-enabled development database and run `node --env-file=.env.local scripts/migrate.mjs`. Use a separate TEST_DATABASE_URL for integration tests or leave unset for in-memory PostgreSQL.

## Checks

Run `npm test`, `npx eslint src tests scripts`, `npm run build` and, with Chrome and the local preview running, `node scripts/browser.mjs`. The provider test mocks Groq. See tests/browser.md for manual checks.

## Future Render deployment

Only after approval, connect the app repository as a Node web service. Create or select Render Postgres in the same workspace and region. Set its internal DATABASE_URL and the Groq variables on the server. Build with `npm ci && npm run build`. Start with `npm run db:migrate && exec ./node_modules/.bin/next start -H 0.0.0.0 -p "$PORT"`. Check /api/health and /api/day. Verify a real Groq report and session persistence across a restart. No hosted verification yet. Before opening to public traffic add usage limits for the model endpoint and expiry cleanup for demo sessions.
