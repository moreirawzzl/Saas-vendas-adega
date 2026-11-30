-- One-time migration. Identity tables are intentionally outside the business runtime role.
BEGIN;
CREATE SCHEMA identity;
REVOKE ALL ON SCHEMA identity FROM PUBLIC;
CREATE TABLE identity.account (
 id uuid PRIMARY KEY,
 tenant_id uuid NOT NULL,
 tenant_slug text NOT NULL CHECK(tenant_slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
 email text NOT NULL CHECK(email=lower(email) AND length(email)<=254),
 password_hash text NOT NULL,
 totp_encrypted text NOT NULL,
 last_totp_step bigint NOT NULL DEFAULT -1,
 active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tenant_slug,email), UNIQUE(tenant_id,id),
 FOREIGN KEY(tenant_id,id) REFERENCES app.membership(tenant_id,user_id)
);
CREATE TABLE identity.session (
 token_hash text PRIMARY KEY CHECK(token_hash ~ '^[0-9a-f]{64}$'),
 account_id uuid NOT NULL REFERENCES identity.account(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 last_seen_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL,
 revoked_at timestamptz
);
CREATE INDEX session_account_idx ON identity.session(account_id);
CREATE TABLE identity.login_limit (
 bucket text PRIMARY KEY CHECK(length(bucket)<=80),
 window_start timestamptz NOT NULL,
 attempts integer NOT NULL CHECK(attempts>0)
);
CREATE TABLE identity.auth_event (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 account_id uuid REFERENCES identity.account(id),
 event text NOT NULL CHECK(event IN ('login_success','login_failure','logout')),
 created_at timestamptz NOT NULL DEFAULT now()
);
-- Role provisioned separately. No privileges on app schema or business tables.
GRANT USAGE ON SCHEMA identity TO adega_auth;
GRANT SELECT(id,tenant_id,tenant_slug,email,password_hash,totp_encrypted,last_totp_step,active) ON identity.account TO adega_auth;
GRANT UPDATE(last_totp_step) ON identity.account TO adega_auth;
GRANT SELECT,INSERT ON identity.session TO adega_auth;
GRANT UPDATE(last_seen_at,revoked_at) ON identity.session TO adega_auth;
GRANT SELECT,INSERT,UPDATE ON identity.login_limit TO adega_auth;
GRANT INSERT(account_id,event) ON identity.auth_event TO adega_auth;
GRANT USAGE ON SEQUENCE identity.auth_event_id_seq TO adega_auth;
COMMIT;
