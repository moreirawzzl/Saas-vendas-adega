// Local administrator provisioning only. Never invoke via HTTP or pass a password in CLI arguments.
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {hashPassword,newSecret,base32,encryptTotp,normalizeLogin,matchTotp} from '../packages/auth/src/credentials.mjs';
if(process.env.ADEGA_LOCAL_AUTH!=='1'||!process.env.MIGRATION_DATABASE_URL||!process.env.ADEGA_TOTP_KEY||!process.stdin.isTTY)throw new Error('Use terminal local interativo e configure .env.');
const output=new Writable({write(chunk,enc,cb){if(!muted)process.stdout.write(chunk,enc);cb()}});let muted=false;
const rl=createInterface({input:process.stdin,output,terminal:true});
async function hidden(prompt){process.stdout.write(prompt);muted=true;try{return await rl.question('')}finally{muted=false;process.stdout.write('\n')}}
const client=new pg.Client({connectionString:process.env.MIGRATION_DATABASE_URL});
try{
 const name=(await rl.question('Nome da adega: ')).trim();const slug=await rl.question('Identificador (ex. minha-adega): ');const email=await rl.question('E-mail do proprietário: ');const login=normalizeLogin(slug,email);
 if(!login||!name||name.length>120)throw new Error('Dados inválidos.');
 const password=await hidden('Senha (12+ caracteres): ');const confirm=await hidden('Repita a senha: ');if(password!==confirm)throw new Error('Senhas diferentes.');
 const encoded=await hashPassword(password);const accountId=randomUUID();const tenantId=randomUUID();const secret=newSecret();
 console.log('Chave de configuração do autenticador (TOTP, SHA1, 6 dígitos, 30 s). Não compartilhe: '+base32(secret));
 const otp=await hidden('Código atual do autenticador: ');const step=matchTotp(secret,otp);if(step===null)throw new Error('Código inválido.');
 const encrypted=encryptTotp(secret,process.env.ADEGA_TOTP_KEY,accountId);
 await client.connect();await client.query('BEGIN');
 try{
 await client.query("SELECT set_config('app.tenant_id',$1,true)",[tenantId]);
 await client.query('INSERT INTO app.tenant(id,slug,name) VALUES($1,$2,$3)',[tenantId,login.tenant,name]);
 await client.query("INSERT INTO app.membership(tenant_id,id,user_id,role) VALUES($1,$2,$3,'owner')",[tenantId,randomUUID(),accountId]);
 await client.query('INSERT INTO identity.account(id,tenant_id,tenant_slug,email,password_hash,totp_encrypted,last_totp_step) VALUES($1,$2,$3,$4,$5,$6,$7)',[accountId,tenantId,login.tenant,login.email,encoded,encrypted,step]);
 await client.query('COMMIT');console.log('Proprietário criado. Aguarde o próximo código TOTP antes de entrar.');
 }catch(e){await client.query('ROLLBACK');throw e}
}catch(e){console.error('Não foi possível criar proprietário. Verifique dados, conexão e se o identificador já existe.');process.exitCode=1}finally{rl.close();await client.end().catch(()=>{})}
