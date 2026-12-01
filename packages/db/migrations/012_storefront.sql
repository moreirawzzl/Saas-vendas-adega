BEGIN;
-- Public directory contains only opt-in store identifiers, not business or customer records.
CREATE TABLE app.storefront (
 tenant_id uuid PRIMARY KEY REFERENCES app.tenant(id),
 slug text NOT NULL UNIQUE CHECK(slug ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
 enabled boolean NOT NULL DEFAULT false
);
ALTER TABLE app.storefront ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.storefront FORCE ROW LEVEL SECURITY;
CREATE POLICY storefront_read ON app.storefront FOR SELECT USING (enabled OR tenant_id=app.current_tenant());
CREATE POLICY storefront_insert ON app.storefront FOR INSERT WITH CHECK (tenant_id=app.current_tenant());
CREATE POLICY storefront_update ON app.storefront FOR UPDATE USING (tenant_id=app.current_tenant()) WITH CHECK (tenant_id=app.current_tenant());
GRANT SELECT,INSERT ON app.storefront TO adega_app;
GRANT UPDATE(enabled) ON app.storefront TO adega_app;
ALTER TABLE app.customer_order ALTER COLUMN actor_id DROP NOT NULL;
ALTER TABLE app.customer_order ADD COLUMN public_request_hash text;
ALTER TABLE app.customer_order ADD CONSTRAINT public_order_origin CHECK (
 (actor_id IS NOT NULL AND public_request_hash IS NULL) OR
 (actor_id IS NULL AND channel='online' AND customer_id IS NOT NULL AND public_request_hash IS NOT NULL AND public_request_hash ~ '^[0-9a-f]{64}$')
);
CREATE INDEX public_order_recent ON app.customer_order(tenant_id,created_at DESC) WHERE public_request_hash IS NOT NULL;
COMMIT;
