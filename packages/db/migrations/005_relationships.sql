BEGIN;
CREATE TABLE app.contact (
 tenant_id uuid NOT NULL REFERENCES app.tenant(id),id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('customer','supplier')),
 name text NOT NULL CHECK(length(name) BETWEEN 2 AND 120),
 phone text NOT NULL DEFAULT '' CHECK(length(phone)<=20),
 email text NOT NULL DEFAULT '' CHECK(length(email)<=254),
 note text NOT NULL DEFAULT '' CHECK(length(note)<=300),
 active boolean NOT NULL DEFAULT true,created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id)
);
CREATE INDEX contact_search_idx ON app.contact(tenant_id,kind,active,name);
ALTER TABLE app.sale ADD COLUMN customer_id uuid;
ALTER TABLE app.sale ADD FOREIGN KEY(tenant_id,customer_id) REFERENCES app.contact(tenant_id,id);
ALTER TABLE app.product ADD COLUMN supplier_id uuid;
ALTER TABLE app.product ADD FOREIGN KEY(tenant_id,supplier_id) REFERENCES app.contact(tenant_id,id);
CREATE TABLE app.sale_reversal(
 tenant_id uuid NOT NULL,sale_id uuid NOT NULL,actor_id uuid NOT NULL,
 reason text NOT NULL CHECK(length(reason) BETWEEN 3 AND 180),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,sale_id),
 FOREIGN KEY(tenant_id,sale_id) REFERENCES app.sale(tenant_id,id),
 FOREIGN KEY(tenant_id,actor_id) REFERENCES app.membership(tenant_id,user_id)
);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['contact','sale_reversal'] LOOP
 EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('ALTER TABLE app.%I FORCE ROW LEVEL SECURITY',t);
 EXECUTE format('CREATE POLICY tenant_scope ON app.%I USING (tenant_id=app.current_tenant()) WITH CHECK (tenant_id=app.current_tenant())',t);
 END LOOP;
END $$;
GRANT SELECT,INSERT ON app.contact,app.sale_reversal TO adega_app;
GRANT UPDATE(name,phone,email,note,active) ON app.contact TO adega_app;
GRANT UPDATE(supplier_id) ON app.product TO adega_app;
COMMIT;
