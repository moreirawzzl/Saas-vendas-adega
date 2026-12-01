BEGIN;
CREATE TABLE app.subscription(
 tenant_id uuid PRIMARY KEY REFERENCES app.tenant(id),
 plan text NOT NULL CHECK(plan IN ('trial','standard','professional')),
 status text NOT NULL CHECK(status IN ('active','suspended','cancelled')),
 valid_until timestamptz NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(isfinite(valid_until))
);
CREATE TABLE app.subscription_event(
 tenant_id uuid NOT NULL REFERENCES app.tenant(id),id bigint GENERATED ALWAYS AS IDENTITY,
 plan text NOT NULL CHECK(plan IN ('trial','standard','professional')),
 status text NOT NULL CHECK(status IN ('active','suspended','cancelled')),
 valid_until timestamptz NOT NULL, reason text NOT NULL CHECK(length(reason) BETWEEN 3 AND 200),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id)
);
ALTER TABLE app.subscription ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.subscription FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON app.subscription USING(tenant_id=app.current_tenant()) WITH CHECK(tenant_id=app.current_tenant());
ALTER TABLE app.subscription_event ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.subscription_event FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON app.subscription_event USING(tenant_id=app.current_tenant()) WITH CHECK(tenant_id=app.current_tenant());
GRANT SELECT ON app.subscription TO adega_app;
COMMIT;
