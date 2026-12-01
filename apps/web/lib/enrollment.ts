import 'server-only';
import {base32,decryptTotp,digest,hashPassword,matchTotp} from '../../../packages/auth/src/credentials.mjs';
import {authEnabled,withDb} from './db';
type Details={account_id:string;tenant_slug:string;email:string;display_name:string;totp_encrypted:string};
const valid=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{43}$/.test(v);
export async function enrollmentDetails(token:unknown){if(!authEnabled()||!valid(token))return null;return withDb('identity',async c=>(await c.query('SELECT * FROM identity.enrollment_details($1)',[digest(token)])).rows[0] as Details|undefined);}
export async function enrollmentPreview(token:unknown){const e=await enrollmentDetails(token);if(!e)return null;return {tenant:e.tenant_slug,name:e.display_name,email:e.email,secret:base32(decryptTotp(e.totp_encrypted,process.env.ADEGA_TOTP_KEY!,e.account_id))}}
export async function finishEnrollment(token:unknown,password:unknown,confirmation:unknown,otp:unknown){
 if(!authEnabled()||!valid(token)||typeof password!=='string'||password!==confirmation||password.length<12||Buffer.byteLength(password)>512||typeof otp!=='string'||!/^\d{6}$/.test(otp))return false;
 const hash=digest(token);
 const allowed=await withDb('identity',async c=>{const r=await c.query(`INSERT INTO identity.login_limit(bucket,window_start,attempts) VALUES($1,now(),1) ON CONFLICT(bucket) DO UPDATE SET window_start=CASE WHEN identity.login_limit.window_start<=now()-interval '5 minutes' THEN now() ELSE identity.login_limit.window_start END, attempts=CASE WHEN identity.login_limit.window_start<=now()-interval '5 minutes' THEN 1 ELSE LEAST(identity.login_limit.attempts+1,1000000) END RETURNING attempts`,['enroll:'+hash]);return Number(r.rows[0].attempts)<=5});
 if(!allowed)return false;
 const e=await enrollmentDetails(token);if(!e)return false;
 const step=matchTotp(decryptTotp(e.totp_encrypted,process.env.ADEGA_TOTP_KEY!,e.account_id),otp);if(step===null)return false;
 const encoded=await hashPassword(password);
 return withDb('identity',async c=>(await c.query('SELECT identity.complete_enrollment($1,$2,$3) AS done',[hash,encoded,step])).rows[0].done===true);
}
