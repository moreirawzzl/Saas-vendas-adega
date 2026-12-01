BEGIN;
INSERT INTO app.tenant(id,slug,name) VALUES ('96000000-0000-4000-8000-000000000001','commercial-a','Commercial A'),('96000000-0000-4000-8000-000000000002','commercial-b','Commercial B');
INSERT INTO app.subscription(tenant_id,plan,status,valid_until) VALUES ('96000000-0000-4000-8000-000000000001','trial','active',now()+interval '1 day');
SET LOCAL ROLE adega_app;
SELECT set_config('app.tenant_id','96000000-0000-4000-8000-000000000001',true);
DO $$ BEGIN
 IF (SELECT count(*) FROM app.subscription)<>1 THEN RAISE EXCEPTION 'Subscription invisible';END IF;
 BEGIN UPDATE app.subscription SET status='active';RAISE EXCEPTION 'Runtime can edit billing';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM 1 FROM app.subscription_event;RAISE EXCEPTION 'Runtime can read commercial admin history';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
SELECT set_config('app.tenant_id','96000000-0000-4000-8000-000000000002',true);
DO $$ BEGIN IF EXISTS(SELECT 1 FROM app.subscription) THEN RAISE EXCEPTION 'Subscription leaked';END IF;END $$;
ROLLBACK;
