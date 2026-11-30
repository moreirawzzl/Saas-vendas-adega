-- Synthetic fixtures in a disposable CI database. Entire test is rolled back.
BEGIN;
SELECT set_config('app.tenant_id','00000000-0000-7000-8000-000000000001',true);
INSERT INTO app.tenant(id,slug,name) VALUES('00000000-0000-7000-8000-000000000001','synthetic-a','Synthetic A');
INSERT INTO app.membership(tenant_id,id,user_id,role) VALUES('00000000-0000-7000-8000-000000000001','00000000-0000-7000-8000-000000000011','00000000-0000-7000-8000-000000000012','owner');
INSERT INTO identity.account(id,tenant_id,tenant_slug,email,password_hash,totp_encrypted) VALUES('00000000-0000-7000-8000-000000000012','00000000-0000-7000-8000-000000000001','synthetic-a','test@example.invalid','synthetic-not-a-password','synthetic-not-a-secret');
SET LOCAL ROLE adega_app;
DO $$ BEGIN
 IF has_schema_privilege(current_user,'identity','USAGE') THEN RAISE EXCEPTION 'Runtime can access identity'; END IF;
END $$;
RESET ROLE;
SET LOCAL ROLE adega_auth;
DO $$ DECLARE n int; BEGIN
 IF has_schema_privilege(current_user,'app','USAGE') THEN RAISE EXCEPTION 'Auth role can access business'; END IF;
 IF (SELECT rolbypassrls OR rolsuper FROM pg_roles WHERE rolname=current_user) THEN RAISE EXCEPTION 'Unsafe auth role'; END IF;
 UPDATE identity.account SET last_totp_step=100 WHERE id='00000000-0000-7000-8000-000000000012' AND last_totp_step<100 AND active;
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>1 THEN RAISE EXCEPTION 'Initial OTP failed'; END IF;
 UPDATE identity.account SET last_totp_step=100 WHERE id='00000000-0000-7000-8000-000000000012' AND last_totp_step<100 AND active;
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>0 THEN RAISE EXCEPTION 'OTP replay succeeded'; END IF;
 BEGIN UPDATE identity.account SET active=false WHERE id='00000000-0000-7000-8000-000000000012'; RAISE EXCEPTION 'Auth can modify account status'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 INSERT INTO identity.session(token_hash,account_id,expires_at) VALUES(repeat('a',64),'00000000-0000-7000-8000-000000000012',now()+interval '8 hours');
 UPDATE identity.session SET revoked_at=now() WHERE token_hash=repeat('a',64) AND revoked_at IS NULL;
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>1 THEN RAISE EXCEPTION 'Revocation failed'; END IF;
 IF EXISTS(SELECT 1 FROM identity.session WHERE token_hash=repeat('a',64) AND revoked_at IS NULL AND expires_at>now()) THEN RAISE EXCEPTION 'Revoked session still valid'; END IF;
 BEGIN DELETE FROM identity.session WHERE token_hash=repeat('a',64); RAISE EXCEPTION 'Auth role can delete sessions'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 INSERT INTO identity.auth_event(account_id,event) VALUES('00000000-0000-7000-8000-000000000012','login_success');
END $$;
RESET ROLE;
ROLLBACK;
