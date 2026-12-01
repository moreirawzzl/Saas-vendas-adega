import 'server-only';
import {releaseConfig} from './release-config.mjs';
import {subscriptionAllows,type Subscription} from '../../../packages/core/src/subscription';
import {Pool,type PoolClient} from 'pg';
let identity:Pool|undefined;let business:Pool|undefined;
export const commercialRequired=()=>process.env.NODE_ENV==='production'||process.env.ADEGA_REQUIRE_SUBSCRIPTION==='1';
export function authEnabled(){if(process.env.NODE_ENV==='production')return releaseConfig(process.env).ok;return process.env.NODE_ENV==='development'&&process.env.ADEGA_LOCAL_AUTH==='1'&&!!process.env.AUTH_DATABASE_URL&&!!process.env.APP_DATABASE_URL&&!!process.env.AUTH_SECRET&&/^[a-f0-9]{64}$/i.test(process.env.ADEGA_TOTP_KEY??'')}
function pool(kind:'identity'|'business'){
 if(!authEnabled())throw new Error('Authentication is disabled');
 const options={max:4,connectionTimeoutMillis:3000,idleTimeoutMillis:15000,statement_timeout:5000};
 if(kind==='identity')return identity??=new Pool({...options,connectionString:process.env.AUTH_DATABASE_URL});
 return business??=new Pool({...options,connectionString:process.env.APP_DATABASE_URL});
}
export async function withDb<T>(kind:'identity'|'business',fn:(c:PoolClient)=>Promise<T>):Promise<T>{
 const c=await pool(kind).connect();
 try{const r=await c.query("SELECT current_user AS name, rolsuper, rolbypassrls,rolcreaterole,rolcreatedb FROM pg_roles WHERE rolname=current_user");const role=r.rows[0];if(!role||role.name!==(kind==='identity'?'adega_auth':'adega_app')||role.rolsuper||role.rolbypassrls||role.rolcreaterole||role.rolcreatedb)throw new Error('Unsafe database role');return await fn(c)}finally{c.release()}
}
export async function membership(tenantId:string,accountId:string){
 return withDb('business',async c=>{await c.query('BEGIN');try{
 await c.query("SELECT set_config('app.tenant_id',$1,true)",[tenantId]);
 const plan=(await c.query('SELECT plan,status,valid_until FROM app.subscription WHERE tenant_id=$1',[tenantId])).rows[0] as Subscription|undefined;
 if(!subscriptionAllows(plan,commercialRequired())){await c.query('ROLLBACK');return undefined;}
 const r=await c.query("SELECT m.role,t.name,m.can_sell,m.can_view_own_sales,m.session_version,m.display_name FROM app.membership m JOIN app.tenant t ON t.id=m.tenant_id WHERE m.tenant_id=$1 AND m.user_id=$2 AND m.active",[tenantId,accountId]);
 await c.query('COMMIT');return r.rows[0] as {role:string;name:string;can_sell:boolean;can_view_own_sales:boolean;session_version:number;display_name:string}|undefined;
 }catch(e){await c.query('ROLLBACK');throw e}});
}
