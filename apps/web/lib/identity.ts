import 'server-only';
import {randomBytes} from 'node:crypto';
import {hashPassword,verifyPassword,decryptTotp,matchTotp,newSessionToken,digest,normalizeLogin} from '../../../packages/auth/src/credentials.mjs';
import {authEnabled,withDb,membership} from './db';
type Account={id:string;tenant_id:string;password_hash:string;totp_encrypted:string;active:boolean};
let dummy:Promise<string>|undefined;
async function limit(bucket:string,max:number){
 return withDb('identity',async c=>{const r=await c.query(`INSERT INTO identity.login_limit(bucket,window_start,attempts) VALUES($1,now(),1)
 ON CONFLICT(bucket) DO UPDATE SET window_start=CASE WHEN identity.login_limit.window_start<=now()-interval '5 minutes' THEN now() ELSE identity.login_limit.window_start END,
 attempts=CASE WHEN identity.login_limit.window_start<=now()-interval '5 minutes' THEN 1 ELSE LEAST(identity.login_limit.attempts+1,1000000) END RETURNING attempts`,[bucket]);return Number(r.rows[0].attempts)<=max});
}
export async function login(credentials:Partial<Record<string,unknown>>){
 if(!authEnabled()||!await limit('global',60))return null;
 const normalized=normalizeLogin(credentials.tenant,credentials.email);
 if(!normalized||typeof credentials.password!=='string'||Buffer.byteLength(credentials.password)>512||typeof credentials.otp!=='string'||!/^\d{6}$/.test(credentials.otp))return null;
 if(!await limit('account:'+digest(normalized.tenant+'\0'+normalized.email),5))return null;
 const account=await withDb('identity',async c=>(await c.query('SELECT id,tenant_id,password_hash,totp_encrypted,active FROM identity.account WHERE tenant_slug=$1 AND email=$2',[normalized.tenant,normalized.email])).rows[0] as Account|undefined);
 const encoded=account?.password_hash??await(dummy??=hashPassword(randomBytes(32).toString('hex')));
 const goodPassword=await verifyPassword(encoded,credentials.password);
 if(!account||!account.active||!goodPassword){await failure(account?.id);return null}
 const secret=decryptTotp(account.totp_encrypted,process.env.ADEGA_TOTP_KEY!,account.id);
 const step=matchTotp(secret,credentials.otp);
 const member=await membership(account.tenant_id,account.id);
 if(step===null||!member){await failure(account.id);return null}
 const sid=newSessionToken();
 const ok=await withDb('identity',async c=>{await c.query('BEGIN');try{
 const updated=await c.query('UPDATE identity.account SET last_totp_step=$1 WHERE id=$2 AND active AND last_totp_step<$1',[step,account.id]);
 if(updated.rowCount!==1){await c.query('ROLLBACK');return false}
 await c.query("INSERT INTO identity.session(token_hash,account_id,expires_at,membership_version) VALUES($1,$2,now()+interval '8 hours',$3)",[digest(sid),account.id,member.session_version]);
 await c.query("INSERT INTO identity.auth_event(account_id,event) VALUES($1,'login_success')",[account.id]);
 await c.query('COMMIT');return true;
 }catch(e){await c.query('ROLLBACK');throw e}});
 if(!ok){await failure(account.id);return null}
 return {id:account.id,sid};
}
async function failure(id?:string){await withDb('identity',async c=>{await c.query("INSERT INTO identity.auth_event(account_id,event) VALUES($1,'login_failure')",[id??null])})}
export async function resolveSession(sid:unknown){
 if(!authEnabled()||typeof sid!=='string'||!(/^[A-Za-z0-9_-]{43}$/.test(sid)))return null;
 const account=await withDb('identity',async c=>(await c.query(`UPDATE identity.session s SET last_seen_at=now() FROM identity.account a
 WHERE s.account_id=a.id AND s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now() AND s.last_seen_at>now()-interval '30 minutes' AND a.active RETURNING a.id,a.tenant_id,s.membership_version`,[digest(sid)])).rows[0] as {id:string;tenant_id:string;membership_version:number}|undefined);
 if(!account)return null;
 const member=await membership(account.tenant_id,account.id);if(!member||member.session_version!==account.membership_version)return null;
 return {id:account.id,tenantId:account.tenant_id,role:member.role,tenantName:member.name,canSell:member.can_sell,canViewOwnSales:member.can_view_own_sales,sessionVersion:member.session_version,displayName:member.display_name};
}
export async function revokeSession(sid:unknown){
 if(!authEnabled()||typeof sid!=='string'||!(/^[A-Za-z0-9_-]{43}$/.test(sid)))return;
 await withDb('identity',async c=>{await c.query('BEGIN');try{const r=await c.query('UPDATE identity.session SET revoked_at=now() WHERE token_hash=$1 AND revoked_at IS NULL RETURNING account_id',[digest(sid)]);if(r.rows[0])await c.query("INSERT INTO identity.auth_event(account_id,event) VALUES($1,'logout')",[r.rows[0].account_id]);await c.query('COMMIT')}catch(e){await c.query('ROLLBACK');throw e}})
}
