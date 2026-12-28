BEGIN;
CREATE TABLE IF NOT EXISTS orveo_users (
 id text PRIMARY KEY, email text NOT NULL, name text NOT NULL, picture text,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS orveo_sessions (
 token_hash text PRIMARY KEY, user_id text NOT NULL REFERENCES orveo_users(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS orveo_snapshots (
 user_id text PRIMARY KEY REFERENCES orveo_users(id) ON DELETE CASCADE,
 revision bigint NOT NULL DEFAULT 1, data jsonb NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT snapshot_object CHECK(jsonb_typeof(data)='object')
);
CREATE INDEX IF NOT EXISTS orveo_sessions_expiry ON orveo_sessions(expires_at);
ALTER TABLE orveo_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE orveo_snapshots FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS orveo_owner ON orveo_snapshots;
CREATE POLICY orveo_owner ON orveo_snapshots USING (user_id=current_setting('orveo.user_id',true)) WITH CHECK (user_id=current_setting('orveo.user_id',true));
COMMIT;
