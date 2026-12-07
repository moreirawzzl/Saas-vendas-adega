// Administrative local rotation; no changes unless a new authenticator code is confirmed.
import pg from 'pg';
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {hashPassword,newSecret,base32,encryptTotp,normalizeLogin,matchTotp} from '../packages/auth/src/credentials.mjs';
if(process.env.VERCEL||!process.stdout.isTTY||!process.env.MIGRATION_DATABASE_URL||!process.env.ADEGA_TOTP_KEY||!process.stdin.isTTY)throw new Error('Use terminal administrativo local.');
const url=new URL(process.env.MIGRATION_DATABASE_URL);
if(url.search!=='?sslmode=verify-full'||!/^postgres(ql)?:$/.test(url.protocol)||!/^[a-f0-9]{64}$/i.test(process.env.ADEGA_TOTP_KEY))throw new Error('Confira TLS e chave TOTP.');
let muted=false;const rl=createInterface({input:process.stdin,output:new Writable({write(chunk,enc,cb){if(!muted)process.stdout.write(chunk,enc);cb()}}),terminal:true});
async function hidden(prompt){process.stdout.write(prompt);muted=true;try{return await rl.question('')}finally{muted=false;process.stdout.write('\n')}}
const c=new pg.Client({connectionString:url.toString()});
try{
 const login=normalizeLogin(await rl.question('Identificador da adega: '),await rl.question('E-mail da conta: '));if(!login)throw new Error('Dados inválidos.');
 await c.connect();const account=(await c.query('SELECT id,tenant_id FROM identity.account WHERE tenant_slug=$1 AND email=$2 AND active',[login.tenant,login.email])).rows[0];if(!account)throw new Error('Conta não encontrada.');
 if(await rl.question('Identidade conferida por canal cadastrado? Digite o e-mail novamente: ')!==login.email)throw Error();
 const password=await hidden('Nova senha de pelo menos 12 caracteres: ');
 if(password!==await hidden('Repita a senha: '))throw Error();
 const encoded=await hashPassword(password);
 const secret=newSecret();console.log('Configure a nova chave no autenticador, sem compartilhar: '+base32(secret));
 const step=matchTotp(secret,await hidden('Código atual do novo autenticador: '));if(step===null)throw new Error('Código inválido.');
 await c.query('BEGIN');try{
 await c.query("SELECT set_config('app.tenant_id',$1,true)",[account.tenant_id]);
 const updated=await c.query('UPDATE identity.account SET totp_encrypted=$1,last_totp_step=$2,password_hash=$4 WHERE id=$3 AND active AND email=$5',[encryptTotp(secret,process.env.ADEGA_TOTP_KEY,account.id),step,account.id,encoded,login.email]);
 const member=await c.query('UPDATE app.membership SET session_version=session_version+1 WHERE tenant_id=$1 AND user_id=$2 AND active',[account.tenant_id,account.id]);
 if(updated.rowCount!==1||member.rowCount!==1)throw Error();
 await c.query('UPDATE identity.session SET revoked_at=now() WHERE account_id=$1 AND revoked_at IS NULL',[account.id]);
 await c.query('COMMIT');console.log('Novo autenticador ativado; sessões antigas revogadas. Aguarde o próximo código para entrar.');
 }catch(e){await c.query('ROLLBACK');throw e}
}catch(e){console.error('Não foi possível trocar o autenticador. Código: '+(e.code??'CONFIG'));process.exitCode=1}finally{rl.close();await c.end().catch(()=>{})}
