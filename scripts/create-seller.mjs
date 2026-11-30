// Local administrative enrollment. Employee enters their own password and authenticator.
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {hashPassword,newSecret,base32,encryptTotp,normalizeLogin,matchTotp} from '../packages/auth/src/credentials.mjs';
if(process.env.ADEGA_LOCAL_AUTH!=='1'||!process.env.MIGRATION_DATABASE_URL||!process.env.ADEGA_TOTP_KEY||!process.stdin.isTTY)throw new Error('Use terminal administrativo local.');
let muted=false;const output=new Writable({write(chunk,enc,cb){if(!muted)process.stdout.write(chunk,enc);cb()}});
const rl=createInterface({input:process.stdin,output,terminal:true});
async function hidden(prompt){process.stdout.write(prompt);muted=true;try{return await rl.question('')}finally{muted=false;process.stdout.write('\n')}}
const c=new pg.Client({connectionString:process.env.MIGRATION_DATABASE_URL});
try{
 const slug=await rl.question('Identificador da adega existente: '),name=(await rl.question('Nome do vendedor: ')).trim(),email=await rl.question('E-mail do vendedor: '),login=normalizeLogin(slug,email);
 if(!login||name.length<2||name.length>120)throw new Error('Dados inválidos.');
 const password=await hidden('Senha do vendedor (12+ caracteres): ');if(password!==await hidden('Repita a senha: '))throw new Error('Senhas diferentes.');
 const encoded=await hashPassword(password),accountId=randomUUID(),secret=newSecret();
 console.log('Chave privada do autenticador do vendedor (TOTP, SHA1, 6 dígitos, 30s): '+base32(secret));
 const step=matchTotp(secret,await hidden('Código atual: '));if(step===null)throw new Error('Código inválido.');
 await c.connect();await c.query('BEGIN');
 try{
 const tenant=(await c.query('SELECT id FROM app.tenant WHERE slug=$1',[login.tenant])).rows[0];if(!tenant)throw new Error('Adega não encontrada.');
 await c.query("SELECT set_config('app.tenant_id',$1,true)",[tenant.id]);
 await c.query("INSERT INTO app.membership(tenant_id,id,user_id,role,display_name,can_sell,can_view_own_sales) VALUES($1,$2,$3,'seller',$4,true,true)",[tenant.id,randomUUID(),accountId,name]);
 await c.query('INSERT INTO identity.account(id,tenant_id,tenant_slug,email,password_hash,totp_encrypted,last_totp_step) VALUES($1,$2,$3,$4,$5,$6,$7)',[accountId,tenant.id,login.tenant,login.email,encoded,encryptTotp(secret,process.env.ADEGA_TOTP_KEY,accountId),step]);
 await c.query('COMMIT');console.log('Vendedor criado. Aguarde o próximo código para entrar.');
 }catch(e){await c.query('ROLLBACK');throw e}
}catch(e){console.error('Não foi possível cadastrar. Confira adega, dados e conexão; código '+(e.code??'CONFIG'));process.exitCode=1}finally{rl.close();await c.end().catch(()=>{})}
