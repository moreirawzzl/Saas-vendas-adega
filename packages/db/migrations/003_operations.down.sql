-- Destructive rollback; disposable database only. Never apply to commercial data.
BEGIN;
REVOKE INSERT ON app.product,app.stock_ledger,app.audit_log,app.outbox_event FROM adega_app;
REVOKE UPDATE(name,price_cents,cost_cents,min_stock,on_hand) ON app.product FROM adega_app;
ALTER TABLE app.stock_ledger DROP COLUMN sale_id,DROP COLUMN actor_id;
DROP INDEX app.stock_recent_idx;
DROP TABLE app.sale_item,app.sale;
ALTER TABLE app.product DROP COLUMN cost_cents,DROP COLUMN min_stock;
COMMIT;
