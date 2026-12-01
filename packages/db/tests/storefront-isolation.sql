BEGIN;
INSERT INTO app.tenant(id,slug,name) VALUES('00000000-0000-4000-8000-000000000081','shop-one','Shop One'),('00000000-0000-4000-8000-000000000082','shop-two','Shop Two');
INSERT INTO app.storefront(tenant_id,slug,enabled) VALUES('00000000-0000-4000-8000-000000000081','shop-one',true),('00000000-0000-4000-8000-000000000082','shop-two',false);
INSERT INTO app.product(tenant_id,id,sku,name,price_cents,on_hand) VALUES('00000000-0000-4000-8000-000000000082','00000000-0000-4000-8000-000000000083','SKU','private',100,1);
SET LOCAL ROLE adega_app;
SELECT set_config('app.tenant_id','',true);
DO $$ BEGIN IF (SELECT count(*) FROM app.storefront WHERE slug IN ('shop-one','shop-two'))<>1 THEN RAISE EXCEPTION 'Closed shop exposed'; END IF; END $$;
SELECT set_config('app.tenant_id','00000000-0000-4000-8000-000000000081',true);
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM app.product WHERE id='00000000-0000-4000-8000-000000000083') THEN RAISE EXCEPTION 'Cross-tenant product exposed'; END IF;
 UPDATE app.storefront SET enabled=true WHERE slug='shop-two';
 IF FOUND THEN RAISE EXCEPTION 'Cross-tenant storefront update'; END IF;
END $$;
ROLLBACK;
