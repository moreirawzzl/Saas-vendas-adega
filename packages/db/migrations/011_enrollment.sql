BEGIN;
CREATE TABLE identity.enrollment(
 token_hash text PRIMARY KEY CHECK(token_hash ~ '^[0-9a-f]{64}$'),
 tenant_id uuid NOT NULL REFERENCES app.tenant(id), account_id uuid NOT NULL UNIQUE, membership_id uuid NOT NULL,
 tenant_slug text NOT NULL CHECK(tenant_slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
 email text NOT NULL CHECK(email=lower(email) AND length(email)<=254),
 display_name text NOT NULL CHECK(length(display_name) BETWEEN 2 AND 120),
 role text NOT NULL CHECK(role IN ('owner','seller')),
 totp_encrypted text NOT NULL, expires_at timestamptz NOT NULL,
 consumed_at timestamptz, revoked_at timestamptz
);
CREATE UNIQUE INDEX one_open_enrollment ON identity.enrollment(tenant_id,email) WHERE consumed_at IS NULL AND revoked_at IS NULL;
REVOKE ALL ON identity.enrollment FROM PUBLIC,adega_app,adega_auth;
CREATE FUNCTION identity.enrollment_details(p_hash text)
RETURNS TABLE(account_id uuid,tenant_slug text,email text,display_name text,totp_encrypted text)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT e.account_id,e.tenant_slug,e.email,e.display_name,e.totp_encrypted FROM identity.enrollment e
 WHERE e.token_hash=p_hash AND e.consumed_at IS NULL AND e.revoked_at IS NULL AND e.expires_at>now()
$$;
CREATE FUNCTION identity.complete_enrollment(p_hash text,p_password text,p_step bigint)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE e identity.enrollment%ROWTYPE;
BEGIN
 IF p_hash IS NULL OR p_password IS NULL OR p_step IS NULL OR length(p_password)>512 OR p_password NOT LIKE '$argon2id$%' OR abs(p_step-floor(extract(epoch FROM clock_timestamp())/30))>1 THEN RETURN false; END IF;
 SELECT * INTO e FROM identity.enrollment WHERE token_hash=p_hash AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at>clock_timestamp() FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 PERFORM set_config('app.tenant_id',e.tenant_id::text,true);
 PERFORM pg_advisory_xact_lock(hashtextextended(e.tenant_id::text||':enrollment',0));
 IF NOT EXISTS(SELECT 1 FROM app.tenant WHERE id=e.tenant_id AND slug=e.tenant_slug) OR NOT EXISTS(SELECT 1 FROM app.subscription WHERE tenant_id=e.tenant_id AND status='active' AND valid_until>clock_timestamp()) THEN RETURN false; END IF;
 IF e.role='owner' AND EXISTS(SELECT 1 FROM app.membership WHERE tenant_id=e.tenant_id AND role='owner') THEN RETURN false; END IF;
 IF e.role='seller' AND NOT EXISTS(SELECT 1 FROM app.membership WHERE tenant_id=e.tenant_id AND role='owner' AND active) THEN RETURN false; END IF;
 INSERT INTO app.membership(tenant_id,id,user_id,role,display_name,can_sell,can_view_own_sales) VALUES(e.tenant_id,e.membership_id,e.account_id,e.role,e.display_name,e.role='seller',e.role='seller');
 INSERT INTO identity.account(id,tenant_id,tenant_slug,email,password_hash,totp_encrypted,last_totp_step) VALUES(e.account_id,e.tenant_id,e.tenant_slug,e.email,p_password,e.totp_encrypted,p_step);
 UPDATE identity.enrollment SET consumed_at=clock_timestamp(),totp_encrypted='' WHERE token_hash=p_hash;
 INSERT INTO app.audit_log(tenant_id,id,actor_id,action,entity_id,correlation_id) VALUES(e.tenant_id,gen_random_uuid(),e.account_id,'account.enroll',e.account_id,gen_random_uuid());
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION identity.enrollment_details(text),identity.complete_enrollment(text,text,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION identity.enrollment_details(text),identity.complete_enrollment(text,text,bigint) TO adega_auth;
COMMIT;
