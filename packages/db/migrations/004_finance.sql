BEGIN;
CREATE TABLE app.cash_shift(
 tenant_id uuid NOT NULL REFERENCES app.tenant(id),id uuid NOT NULL,
 opened_by uuid NOT NULL,opened_at timestamptz NOT NULL DEFAULT now(),
 opening_cents bigint NOT NULL CHECK(opening_cents BETWEEN 0 AND 1000000000),
 closed_by uuid,closed_at timestamptz,expected_cents bigint,counted_cents bigint,closing_note text,
 PRIMARY KEY(tenant_id,id),
 FOREIGN KEY(tenant_id,opened_by) REFERENCES app.membership(tenant_id,user_id),
 FOREIGN KEY(tenant_id,closed_by) REFERENCES app.membership(tenant_id,user_id),
 CHECK((closed_at IS NULL AND closed_by IS NULL AND expected_cents IS NULL AND counted_cents IS NULL AND closing_note IS NULL)
 OR (closed_at IS NOT NULL AND closed_by IS NOT NULL AND expected_cents IS NOT NULL AND counted_cents>=0 AND closing_note IS NOT NULL AND closed_at>=opened_at))
);
CREATE UNIQUE INDEX one_open_shift ON app.cash_shift(tenant_id) WHERE closed_at IS NULL;
ALTER TABLE app.sale ADD COLUMN cash_shift_id uuid;
ALTER TABLE app.sale ADD CONSTRAINT sale_shift_fk FOREIGN KEY(tenant_id,cash_shift_id) REFERENCES app.cash_shift(tenant_id,id);
CREATE INDEX sale_shift_idx ON app.sale(tenant_id,cash_shift_id);
CREATE TABLE app.expense(
 tenant_id uuid NOT NULL REFERENCES app.tenant(id),id uuid NOT NULL,actor_id uuid NOT NULL,
 category text NOT NULL CHECK(category IN ('rent','utilities','staff','delivery','marketing','fees','tax','other')),
 description text NOT NULL CHECK(length(description) BETWEEN 3 AND 180),
 amount_cents bigint NOT NULL CHECK(amount_cents BETWEEN 1 AND 1000000000),
 payment_method text NOT NULL CHECK(payment_method IN ('cash','pix','debit','credit','transfer')),
 occurred_on date NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),cash_shift_id uuid,
 PRIMARY KEY(tenant_id,id),FOREIGN KEY(tenant_id,actor_id) REFERENCES app.membership(tenant_id,user_id),
 FOREIGN KEY(tenant_id,cash_shift_id) REFERENCES app.cash_shift(tenant_id,id),
 CHECK((payment_method='cash')=(cash_shift_id IS NOT NULL))
);
CREATE INDEX expense_month_idx ON app.expense(tenant_id,occurred_on);
CREATE INDEX expense_shift_idx ON app.expense(tenant_id,cash_shift_id);
CREATE TABLE app.expense_reversal(
 tenant_id uuid NOT NULL,expense_id uuid NOT NULL,actor_id uuid NOT NULL,reason text NOT NULL CHECK(length(reason) BETWEEN 3 AND 180),created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,expense_id),FOREIGN KEY(tenant_id,expense_id) REFERENCES app.expense(tenant_id,id),
 FOREIGN KEY(tenant_id,actor_id) REFERENCES app.membership(tenant_id,user_id)
);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['cash_shift','expense','expense_reversal'] LOOP
 EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('ALTER TABLE app.%I FORCE ROW LEVEL SECURITY',t);
 EXECUTE format('CREATE POLICY tenant_scope ON app.%I USING (tenant_id=app.current_tenant()) WITH CHECK (tenant_id=app.current_tenant())',t);
 END LOOP;
END $$;
GRANT SELECT,INSERT ON app.cash_shift,app.expense,app.expense_reversal TO adega_app;
GRANT UPDATE(closed_by,closed_at,expected_cents,counted_cents,closing_note) ON app.cash_shift TO adega_app;
COMMIT;
