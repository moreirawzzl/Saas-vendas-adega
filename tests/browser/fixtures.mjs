// Synthetic fixtures only. Refuse any database other than dedicated CI service.
import pg from 'pg';
import {hashPassword,encryptTotp,totp} from '../../packages/auth/src/credentials.mjs';
export const password='Synthetic-browser-test-only-123!';
const make=(id,email,role,secret)=>({id,email,role,secret:Buffer.from(secret,'hex')});
export const owner=make('00000000-0000-7000-8000-000000000012','owner@example.invalid','owner','1111111111111111111111111111111111111111');
export const seller=make('00000000-0000-7000-8000-000000000013','seller@example.invalid','seller','2222222222222222222222222222222222222222');
export const tenant='00000000-0000-7000-8000-000000000001';
export const code=account=>totp(account.secret,Math.floor(Date.now()/30000));
export async function seed(){
 if(process.env.ADEGA_E2E!=='1'||!process.env.E2E_ADMIN_DATABASE_URL)throw new Error('Disposable CI database required');
 const url=new URL(process.env.E2E_ADMIN_DATABASE_URL);if(url.hostname!=='127.0.0.1'||url.port!=='5432'||url.pathname!=='/adega_e2e'||url.username!=='postgres')throw new Error('Refusing non-test database');
 const c=new pg.Client({connectionString:url.toString()});
 try{await c.connect();await c.query('BEGIN');await c.query("SELECT set_config('app.tenant_id',$1,true)",[tenant]);
 await c.query('INSERT INTO app.tenant(id,slug,name) VALUES($1,$2,$3)',[tenant,'e2e-adega','Adega E2E']);
 const hash=await hashPassword(password);
 for(const a of [owner,seller]){
 await c.query('INSERT INTO app.membership(tenant_id,id,user_id,role,display_name,can_sell,can_view_own_sales) VALUES($1,$2,$2,$3,$4,true,true)',[tenant,a.id,a.role,a.role==='seller'?'Vendedor E2E':'Proprietário E2E']);
 await c.query('INSERT INTO identity.account(id,tenant_id,tenant_slug,email,password_hash,totp_encrypted) VALUES($1,$2,$3,$4,$5,$6)',[a.id,tenant,'e2e-adega',a.email,hash,encryptTotp(a.secret,process.env.ADEGA_TOTP_KEY,a.id)]);
 }
 await c.query("SELECT set_config('app.tenant_id','00000000-0000-7000-8000-000000000002',true)");
 await c.query("INSERT INTO app.tenant(id,slug,name) VALUES('00000000-0000-7000-8000-000000000002','e2e-other','Outra adega')");
 await c.query("INSERT INTO app.product(tenant_id,id,sku,name,price_cents,on_hand) VALUES('00000000-0000-7000-8000-000000000002','00000000-0000-7000-8000-000000000021','OTHER','Item de outra adega',1000,50)");
 await c.query('COMMIT');
 }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{await c.end()}
}
