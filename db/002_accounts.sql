CREATE TABLE IF NOT EXISTS cr_accounts (
 id uuid PRIMARY KEY,
 email text NOT NULL UNIQUE,
 display_name text NOT NULL,
 password_hash text NOT NULL,
 role text NOT NULL CHECK(role IN ('admin','student')),
 workspace_id uuid REFERENCES demo_days(session_id),
 class_name text,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK ((role='admin')=(workspace_id IS NOT NULL))
);
-- Keep existing accounts and their timetable intact when enabling shared access.
DROP INDEX IF EXISTS cr_single_admin;
CREATE TABLE IF NOT EXISTS cr_sessions (
 token_hash text PRIMARY KEY,
 account_id uuid NOT NULL REFERENCES cr_accounts(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS cr_publications (
 schedule_name text NOT NULL,
 class_date date NOT NULL,
 class_name text NOT NULL,
 lectures jsonb NOT NULL,
 published_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(schedule_name,class_date,class_name)
);
