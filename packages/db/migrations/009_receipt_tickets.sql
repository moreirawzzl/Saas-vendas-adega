BEGIN;
CREATE TABLE app.receipt_ticket(tenant_id uuid NOT NULL REFERENCES app.tenant(id),request_id uuid NOT NULL,actor_id uuid NOT NULL,token_hash text NOT NULL CHECK(token_hash ~ '^[a-f0-9]{64}$'),issued_at timestamptz NOT NULL DEFAULT now(),expires_at timestamptz NOT NULL,PRIMARY KEY(tenant_id,request_id),UNIQUE(tenant_id,token_hash),FOREIGN KEY(tenant_id,actor_id) REFERENCES app.membership(tenant_id,user_id),CHECK(expires_at>issued_at AND expires_at<=issued_at+interval '5 minutes'));
ALTER TABLE app.receipt_ticket ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.receipt_ticket FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON app.receipt_ticket USING(tenant_id=app.current_tenant()) WITH CHECK(tenant_id=app.current_tenant());
GRANT SELECT,INSERT,DELETE ON app.receipt_ticket TO adega_app;
COMMIT;
