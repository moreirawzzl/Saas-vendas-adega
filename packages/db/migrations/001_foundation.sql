-- Run as migration owner, never as the application role.
BEGIN;
CREATE SCHEMA app;
REVOKE ALL ON SCHEMA app FROM PUBLIC;
CREATE FUNCTION app.current_tenant() RETURNS uuid LANGUAGE sql STABLE AS $$
 SELECT NULLIF(current_setting('app.tenant_id', true), '')::uuid
$$;
REVOKE ALL ON FUNCTION app.current_tenant() FROM PUBLIC;
CREATE TABLE app.tenant (id uuid PRIMARY KEY, slug text NOT NULL UNIQUE, name text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE app.membership (tenant_id uuid NOT NULL REFERENCES app.tenant(id), id uuid NOT NULL, user_id uuid NOT NULL, role text NOT NULL CHECK (role IN ('owner','admin','seller','stockkeeper','courier','customer')), active boolean NOT NULL DEFAULT true, PRIMARY KEY(tenant_id,id), UNIQUE(tenant_id,user_id));
CREATE TABLE app.product (tenant_id uuid NOT NULL REFERENCES app.tenant(id), id uuid NOT NULL, sku text NOT NULL, name text NOT NULL, price_cents bigint NOT NULL CHECK(price_cents>=0), on_hand bigint NOT NULL DEFAULT 0 CHECK(on_hand>=0), reserved bigint NOT NULL DEFAULT 0 CHECK(reserved>=0 AND reserved<=on_hand), PRIMARY KEY(tenant_id,id), UNIQUE(tenant_id,sku));
CREATE TABLE app.stock_ledger (tenant_id uuid NOT NULL, id uuid NOT NULL, product_id uuid NOT NULL, delta bigint NOT NULL CHECK(delta<>0), reason text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(tenant_id,id), FOREIGN KEY(tenant_id,product_id) REFERENCES app.product(tenant_id,id));
CREATE TABLE app.audit_log (tenant_id uuid NOT NULL REFERENCES app.tenant(id), id uuid NOT NULL, actor_id uuid NOT NULL, action text NOT NULL, entity_id uuid, correlation_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(tenant_id,id));
CREATE TABLE app.outbox_event (tenant_id uuid NOT NULL REFERENCES app.tenant(id), id uuid NOT NULL, event_type text NOT NULL, payload jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), published_at timestamptz, PRIMARY KEY(tenant_id,id));
CREATE TABLE app.idempotency_key (tenant_id uuid NOT NULL REFERENCES app.tenant(id), key text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(tenant_id,key));
ALTER TABLE app.tenant ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.tenant FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON app.tenant USING (id=app.current_tenant()) WITH CHECK (id=app.current_tenant());
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['membership','product','stock_ledger','audit_log','outbox_event','idempotency_key'] LOOP
  EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE app.%I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('CREATE POLICY tenant_scope ON app.%I USING (tenant_id=app.current_tenant()) WITH CHECK (tenant_id=app.current_tenant())',t);
 END LOOP;
END $$;
-- The role is created separately by the provisioning script. No direct mutation grants yet:
-- transactional services must be reviewed before granting write privileges.
GRANT USAGE ON SCHEMA app TO adega_app;
GRANT EXECUTE ON FUNCTION app.current_tenant() TO adega_app;
GRANT SELECT ON app.tenant,app.membership,app.product,app.stock_ledger,app.audit_log,app.outbox_event,app.idempotency_key TO adega_app;
COMMIT;
