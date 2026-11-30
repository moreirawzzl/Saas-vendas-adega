-- Destructive rollback: only a fresh disposable database, explicit approval required.
BEGIN;
DROP TABLE app.idempotency_key,app.outbox_event,app.audit_log,app.stock_ledger,app.product,app.membership,app.tenant;
DROP FUNCTION app.current_tenant();
DROP SCHEMA app;
COMMIT;
