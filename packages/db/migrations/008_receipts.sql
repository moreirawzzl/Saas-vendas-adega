BEGIN;
CREATE TABLE app.receipt_photo(
 tenant_id uuid NOT NULL REFERENCES app.tenant(id),request_id uuid NOT NULL,actor_id uuid NOT NULL,
 sale_id uuid, jpeg bytea NOT NULL CHECK(octet_length(jpeg) BETWEEN 4 AND 750000),
 created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,request_id),
 FOREIGN KEY(tenant_id,actor_id) REFERENCES app.membership(tenant_id,user_id),
 FOREIGN KEY(tenant_id,sale_id) REFERENCES app.sale(tenant_id,id),
 UNIQUE(tenant_id,sale_id),CHECK(sale_id IS NULL OR sale_id=request_id)
);
ALTER TABLE app.receipt_photo ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.receipt_photo FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON app.receipt_photo USING(tenant_id=app.current_tenant()) WITH CHECK(tenant_id=app.current_tenant());
GRANT SELECT,INSERT ON app.receipt_photo TO adega_app;
GRANT UPDATE(sale_id,jpeg,created_at),DELETE ON app.receipt_photo TO adega_app;
COMMIT;
