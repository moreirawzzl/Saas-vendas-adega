// Administrative local rotation; no changes unless a new authenticator code is confirmed.
import pg from 'pg';
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {newSecret,base32,encryptTotp,normalizeLogin,matchTotp} from '../packages/auth/src/credentials.mjs';
if(process.env.ADEGA_LOCAL_AUTH!=='1'||!process.env.MIGRATION_DATABASE_URL||!process.env.ADEGA_TOTP_KEY||!process.stdin.isTTY)throw new Error('Use terminal administrativo local.');
const url=new URL(process.env.MIGRATION_DATABASE_URL);
if(url.hostname!=='127.0.0.1'||url.pathname!=='/adega_dev')throw new Error('Banco local dedicado necessário.');
let muted=false;const rl=createInterface({input:process.stdin,output:new Writable({write(chunk,enc,cb){if(!muted)process.stdout.write(chunk,enc);cb()}}),terminal:true});
async function hidden(prompt){process.stdout.write(prompt);muted=true;try{return await rl.question('')}finally{muted=false;process.stdout.write('\n')}}
const c=new pg.Client({connectionString:url.toString()});
try{
 const login=normalizeLogin(await rl.question('Identificador da adega: '),await rl.question('E-mail da conta: '));if(!login)throw new Error('Dados inválidos.');
 await c.connect();const account=(await c.query('SELECT id FROM identity.account WHERE tenant_slug=$1 AND email=$2',[login.tenant,login.email])).rows[0];if(!account)throw new Error('Conta não encontrada.');
 const secret=newSecret();console.log('Configure a nova chave no autenticador, sem compartilhar: '+base32(secret));
 const step=matchTotp(secret,await hidden('Código atual do novo autenticador: '));if(step===null)throw new Error('Código inválido.');
 await c.query('BEGIN');try{
 await c.query('UPDATE identity.account SET totp_encrypted=$1,last_totp_step=$2 WHERE id=$3',[encryptTotp(secret,process.env.ADEGA_TOTP_KEY,account.id),step,account.id]);
 await c.query('UPDATE identity.session SET revoked_at=now() WHERE account_id=$1 AND revoked_at IS NULL',[account.id]);
 await c.query('COMMIT');console.log('Novo autenticador ativado; sessões antigas revogadas. Aguarde o próximo código para entrar.');
 }catch(e){await c.query('ROLLBACK');throw e}
}catch(e){console.error('Não foi possível trocar o autenticador. Código: '+(e.code??'CONFIG'));process.exitCode=1}finally{rl.close();await c.end().catch(()=>{})}
