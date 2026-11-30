-- Run only in disposable integration database, as migration owner able to SET ROLE.
BEGIN;
SELECT set_config('app.tenant_id','00000000-0000-7000-8000-000000000001',true);
INSERT INTO app.tenant(id,slug,name) VALUES ('00000000-0000-7000-8000-000000000001','synthetic-a','Synthetic A');
INSERT INTO app.product(tenant_id,id,sku,name,price_cents) VALUES ('00000000-0000-7000-8000-000000000001','00000000-0000-7000-8000-000000000011','TEST','Synthetic product A',100);
SELECT set_config('app.tenant_id','00000000-0000-7000-8000-000000000002',true);
INSERT INTO app.tenant(id,slug,name) VALUES ('00000000-0000-7000-8000-000000000002','synthetic-b','Synthetic B');
INSERT INTO app.product(tenant_id,id,sku,name,price_cents) VALUES ('00000000-0000-7000-8000-000000000002','00000000-0000-7000-8000-000000000012','TEST','Synthetic product B',100);
-- Test-only role gets write privileges to exercise WITH CHECK, not production role.
CREATE ROLE adega_rls_test NOLOGIN NOBYPASSRLS NOSUPERUSER;
GRANT USAGE ON SCHEMA app TO adega_rls_test;
GRANT EXECUTE ON FUNCTION app.current_tenant() TO adega_rls_test;
GRANT SELECT,INSERT,UPDATE,DELETE ON app.product TO adega_rls_test;
GRANT SELECT ON app.tenant TO adega_rls_test;
SET LOCAL ROLE adega_rls_test;
SELECT set_config('app.tenant_id','00000000-0000-7000-8000-000000000001',true);
DO $$ DECLARE n int; BEGIN
 IF (SELECT count(*) FROM app.product) <> 1 THEN RAISE EXCEPTION 'RLS read failure'; END IF;
 IF (SELECT count(*) FROM app.tenant) <> 1 THEN RAISE EXCEPTION 'Tenant read failure'; END IF;
 UPDATE app.product SET name='forbidden' WHERE id='00000000-0000-7000-8000-000000000012'; GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>0 THEN RAISE EXCEPTION 'Cross-tenant update succeeded'; END IF;
 DELETE FROM app.product WHERE id='00000000-0000-7000-8000-000000000012'; GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>0 THEN RAISE EXCEPTION 'Cross-tenant delete succeeded'; END IF;
 BEGIN
 INSERT INTO app.product(tenant_id,id,sku,name,price_cents) VALUES ('00000000-0000-7000-8000-000000000002','00000000-0000-7000-8000-000000000013','BAD','Forbidden',100);
 RAISE EXCEPTION 'Cross-tenant insert succeeded'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
 UPDATE app.product SET tenant_id='00000000-0000-7000-8000-000000000002' WHERE id='00000000-0000-7000-8000-000000000011';
 RAISE EXCEPTION 'Cross-tenant move succeeded'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('app.tenant_id','',true);
DO $$ BEGIN IF EXISTS(SELECT 1 FROM app.product) THEN RAISE EXCEPTION 'Missing tenant leaks data'; END IF; END $$;
RESET ROLE;
SET LOCAL ROLE adega_app;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM app.product) THEN RAISE EXCEPTION 'Runtime missing tenant leaks data'; END IF;
IF (SELECT rolbypassrls OR rolsuper FROM pg_roles WHERE rolname=current_user) THEN RAISE EXCEPTION 'Runtime role too privileged'; END IF;
END $$;
ROLLBACK;
