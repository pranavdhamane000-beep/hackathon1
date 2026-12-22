CREATE TABLE IF NOT EXISTS demo_days (
session_id uuid PRIMARY KEY,
revision integer NOT NULL CHECK (revision >= 0),
snapshot jsonb NOT NULL,
updated_at timestamptz NOT NULL DEFAULT now()
);
