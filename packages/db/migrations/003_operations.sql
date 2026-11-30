-- Operational foundation for local testing. Run once after 002.
BEGIN;
ALTER TABLE app.product ADD COLUMN cost_cents bigint NOT NULL DEFAULT 0 CHECK(cost_cents BETWEEN 0 AND 1000000000);
ALTER TABLE app.product ADD COLUMN min_stock bigint NOT NULL DEFAULT 0 CHECK(min_stock BETWEEN 0 AND 1000000);
CREATE TABLE app.sale (
 tenant_id uuid NOT NULL REFERENCES app.tenant(id), id uuid NOT NULL, actor_id uuid NOT NULL,
 request_hash text NOT NULL CHECK(request_hash ~ '^[a-f0-9]{64}$'),
 payment_method text NOT NULL CHECK(payment_method IN ('cash','pix','debit','credit')),
 total_cents bigint NOT NULL CHECK(total_cents>=0), cost_cents bigint NOT NULL CHECK(cost_cents>=0),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id), FOREIGN KEY(tenant_id,actor_id) REFERENCES app.membership(tenant_id,user_id)
);
CREATE INDEX sale_recent_idx ON app.sale(tenant_id,created_at DESC);
CREATE TABLE app.sale_item (
 tenant_id uuid NOT NULL, sale_id uuid NOT NULL, product_id uuid NOT NULL,
 name_snapshot text NOT NULL, quantity bigint NOT NULL CHECK(quantity BETWEEN 1 AND 1000000),
 unit_price_cents bigint NOT NULL CHECK(unit_price_cents>=0), unit_cost_cents bigint NOT NULL CHECK(unit_cost_cents>=0),
 PRIMARY KEY(tenant_id,sale_id,product_id), FOREIGN KEY(tenant_id,sale_id) REFERENCES app.sale(tenant_id,id),
 FOREIGN KEY(tenant_id,product_id) REFERENCES app.product(tenant_id,id)
);
ALTER TABLE app.stock_ledger ADD COLUMN actor_id uuid;
ALTER TABLE app.stock_ledger ADD COLUMN sale_id uuid;
ALTER TABLE app.stock_ledger ADD CONSTRAINT stock_sale_fk FOREIGN KEY(tenant_id,sale_id) REFERENCES app.sale(tenant_id,id);
ALTER TABLE app.stock_ledger ADD CONSTRAINT stock_actor_fk FOREIGN KEY(tenant_id,actor_id) REFERENCES app.membership(tenant_id,user_id);
CREATE INDEX stock_recent_idx ON app.stock_ledger(tenant_id,created_at DESC);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['sale','sale_item'] LOOP
 EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('ALTER TABLE app.%I FORCE ROW LEVEL SECURITY',t);
 EXECUTE format('CREATE POLICY tenant_scope ON app.%I USING (tenant_id=app.current_tenant()) WITH CHECK (tenant_id=app.current_tenant())',t);
 END LOOP;
END $$;
GRANT INSERT ON app.product,app.stock_ledger,app.audit_log,app.outbox_event TO adega_app;
GRANT UPDATE(name,price_cents,cost_cents,min_stock,on_hand) ON app.product TO adega_app;
GRANT SELECT,INSERT ON app.sale,app.sale_item TO adega_app;
COMMIT;
