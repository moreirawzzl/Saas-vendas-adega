BEGIN;
CREATE TABLE app.customer_order(
 tenant_id uuid NOT NULL REFERENCES app.tenant(id),id uuid NOT NULL,actor_id uuid NOT NULL,
 customer_id uuid,channel text NOT NULL CHECK(channel IN ('counter','phone','whatsapp','online')),
 note text NOT NULL DEFAULT '' CHECK(length(note)<=400),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','cancelled','completed')),
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 sale_id uuid, PRIMARY KEY(tenant_id,id),
 FOREIGN KEY(tenant_id,actor_id) REFERENCES app.membership(tenant_id,user_id),
 FOREIGN KEY(tenant_id,customer_id) REFERENCES app.contact(tenant_id,id),
 FOREIGN KEY(tenant_id,sale_id) REFERENCES app.sale(tenant_id,id),
 UNIQUE(tenant_id,sale_id),CHECK((status='completed')=(sale_id IS NOT NULL))
);
CREATE TABLE app.customer_order_item(
 tenant_id uuid NOT NULL,order_id uuid NOT NULL,product_id uuid NOT NULL,
 name_snapshot text NOT NULL,quantity bigint NOT NULL CHECK(quantity BETWEEN 1 AND 1000000),
 price_cents bigint NOT NULL CHECK(price_cents>=0),
 PRIMARY KEY(tenant_id,order_id,product_id),
 FOREIGN KEY(tenant_id,order_id) REFERENCES app.customer_order(tenant_id,id),
 FOREIGN KEY(tenant_id,product_id) REFERENCES app.product(tenant_id,id)
);
CREATE INDEX customer_order_recent ON app.customer_order(tenant_id,created_at DESC);
CREATE TABLE app.customer_followup(
 tenant_id uuid NOT NULL REFERENCES app.tenant(id),id uuid NOT NULL,
 customer_id uuid NOT NULL,actor_id uuid NOT NULL,channel text NOT NULL CHECK(channel IN ('phone','whatsapp','email','other')),
 subject text NOT NULL CHECK(length(subject) BETWEEN 3 AND 180),due_at timestamptz NOT NULL,
 resolved_at timestamptz,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,id),
 FOREIGN KEY(tenant_id,customer_id) REFERENCES app.contact(tenant_id,id),
 FOREIGN KEY(tenant_id,actor_id) REFERENCES app.membership(tenant_id,user_id)
);
CREATE INDEX customer_followup_due ON app.customer_followup(tenant_id,due_at) WHERE resolved_at IS NULL;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['customer_order','customer_order_item','customer_followup'] LOOP
 EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('ALTER TABLE app.%I FORCE ROW LEVEL SECURITY',t);
 EXECUTE format('CREATE POLICY tenant_scope ON app.%I USING (tenant_id=app.current_tenant()) WITH CHECK (tenant_id=app.current_tenant())',t);
 END LOOP;
END $$;
GRANT SELECT,INSERT ON app.customer_order,app.customer_order_item,app.customer_followup TO adega_app;
GRANT UPDATE(status,updated_at,sale_id) ON app.customer_order TO adega_app;
GRANT UPDATE(resolved_at) ON app.customer_followup TO adega_app;
COMMIT;
