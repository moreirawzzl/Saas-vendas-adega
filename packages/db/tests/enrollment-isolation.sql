BEGIN;
INSERT INTO app.tenant(id,slug,name) VALUES ('95000000-0000-4000-8000-000000000001','enroll-test','Enrollment');
INSERT INTO app.subscription(tenant_id,plan,status,valid_until) VALUES ('95000000-0000-4000-8000-000000000001','trial','active',now()+interval '1 day');
INSERT INTO identity.enrollment(token_hash,tenant_id,account_id,membership_id,tenant_slug,email,display_name,role,totp_encrypted,expires_at) VALUES(repeat('c',64),'95000000-0000-4000-8000-000000000001','95000000-0000-4000-8000-000000000002','95000000-0000-4000-8000-000000000003','enroll-test','test@example.invalid','Test Owner','owner','synthetic',now()+interval '1 hour');
SET LOCAL ROLE adega_auth;
DO $$ DECLARE step bigint:=floor(extract(epoch FROM clock_timestamp())/30); BEGIN
 IF EXISTS(SELECT 1 FROM identity.enrollment_details(repeat('d',64))) THEN RAISE EXCEPTION 'Invalid token accepted';END IF;
 BEGIN PERFORM 1 FROM identity.enrollment;RAISE EXCEPTION 'Direct invite access';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 IF NOT identity.complete_enrollment(repeat('c',64),'$argon2id$synthetic',step) THEN RAISE EXCEPTION 'Activation failed';END IF;
 IF identity.complete_enrollment(repeat('c',64),'$argon2id$synthetic',step) THEN RAISE EXCEPTION 'Replay accepted';END IF;
 IF EXISTS(SELECT 1 FROM identity.enrollment_details(repeat('c',64))) THEN RAISE EXCEPTION 'Consumed invite visible';END IF;
END $$;
RESET ROLE;
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM app.membership WHERE tenant_id='95000000-0000-4000-8000-000000000001' AND role='owner') THEN RAISE EXCEPTION 'Membership missing';END IF;END $$;
ROLLBACK;
