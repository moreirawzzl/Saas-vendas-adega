-- Destructive: only for a disposable database with explicit permission.
BEGIN;
DROP TABLE identity.auth_event,identity.login_limit,identity.session,identity.account;
DROP SCHEMA identity;
COMMIT;
