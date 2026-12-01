// Fresh, dedicated local PostgreSQL 16 instance; no Docker or psql required.
import pg from 'pg';
import {randomBytes} from 'node:crypto';
import {readFile,writeFile,rename,unlink} from 'node:fs/promises';
import {parseEnv} from 'node:util';
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=new URL('../',import.meta.url),envPath=new URL('.env',root);
const mode=process.argv[2]??'setup';
if(!['setup','owner','seller','rotate-2fa'].includes(mode)||!process.stdin.isTTY)throw new Error('Use um CMD interativo.');
const secret=()=>randomBytes(32).toString('hex');
const adminPassword=await (async()=>{const output=new Writable({write(_chunk,_enc,cb){cb()}});const rl=createInterface({input:process.stdin,output,terminal:true});process.stdout.write('Senha do usuário postgres (da instalação): ');try{return await rl.question('')}finally{rl.close();process.stdout.write('\n')}})();
if(!adminPassword)throw new Error('Informe a senha do PostgreSQL.');
const url=(user,password,database)=>{const u=new URL('postgresql://127.0.0.1:5432/'+database);u.username=user;u.password=password;return u.toString()};
const adminUrl=url('postgres',adminPassword,'adega_dev');
let original=null;
try{original=await readFile(envPath,'utf8')}catch(e){if(e.code!=='ENOENT')throw e}
const old=original===null?{}:parseEnv(original);
const validSecret=s=>typeof s==='string'&&/^[a-f0-9]{64}$/i.test(s);
function runtimePassword(key,role){if(!old[key])return secret();const u=new URL(old[key]);if(u.protocol!=='postgresql:'||u.hostname!=='127.0.0.1'||!['5432','54329'].includes(u.port)||u.pathname!=='/adega_dev'||u.username!==role||!validSecret(u.password))throw new Error('Configuração existente não reconhecida. Nenhum arquivo alterado.');return u.password}
const appPass=runtimePassword('APP_DATABASE_URL','adega_app'),authPass=runtimePassword('AUTH_DATABASE_URL','adega_auth');
const config={ADEGA_LOCAL_AUTH:'1',AUTH_SECRET:old.AUTH_SECRET||secret(),ADEGA_TOTP_KEY:old.ADEGA_TOTP_KEY||secret(),AUTH_URL:old.AUTH_URL||'http://localhost:3000',APP_DATABASE_URL:url('adega_app',appPass,'adega_dev'),AUTH_DATABASE_URL:url('adega_auth',authPass,'adega_dev'),MIGRATION_DATABASE_URL:''};
if(!validSecret(config.AUTH_SECRET)||!validSecret(config.ADEGA_TOTP_KEY)||!['http://localhost:3000','http://127.0.0.1:3000'].includes(config.AUTH_URL))throw new Error('Configuração .env não reconhecida; não será alterada.');
if(mode==='owner'||mode==='seller'||mode==='rotate-2fa'){
 if(!original||old.APP_DATABASE_URL!==config.APP_DATABASE_URL||old.AUTH_DATABASE_URL!==config.AUTH_DATABASE_URL)throw new Error('Primeiro execute npm run db:windows:setup.');
 const child=spawn(process.execPath,[fileURLToPath(new URL(mode==='seller'?'scripts/create-seller.mjs':mode==='rotate-2fa'?'scripts/rotate-2fa.mjs':'scripts/create-owner.mjs',root))],{cwd:fileURLToPath(root),stdio:'inherit',env:{...process.env,...config,MIGRATION_DATABASE_URL:adminUrl}});
 child.on('error',()=>{process.exitCode=1;console.error('Falha ao iniciar o cadastro.');});child.on('exit',code=>{process.exitCode=code??1});
}else{
 const maintenance=new pg.Client({connectionString:url('postgres',adminPassword,'postgres'),connectionTimeoutMillis:5000});
 const db=new pg.Client({connectionString:adminUrl,connectionTimeoutMillis:5000});
 const read=p=>readFile(new URL('packages/db/'+p,root),'utf8');
 let tmp=null,stage='conexão';
 try{
  await maintenance.connect();
  await maintenance.query('SELECT pg_advisory_lock(8390124)');
  const version=await maintenance.query('SHOW server_version_num');
  if(Math.floor(Number(version.rows[0].server_version_num)/10000)!==16)throw new Error('PostgreSQL 16 required');
  stage='verificação de banco novo';
  const exists=await maintenance.query("SELECT 1 FROM pg_database WHERE datname='adega_dev'");
  const roles=await maintenance.query("SELECT 1 FROM pg_roles WHERE rolname IN ('adega_app','adega_auth')");
  if(exists.rowCount||roles.rowCount)throw new Error('Database or roles already exist');
  stage='criação do banco';await maintenance.query('CREATE DATABASE adega_dev');
  await db.connect();await db.query('SELECT pg_advisory_lock(8390123)');
  stage='criação de papéis';
  await db.query('BEGIN');
  try{for(const [role,password,file] of [['adega_app',appPass,'provision.sql'],['adega_auth',authPass,'provision-auth.sql']]){await db.query(await read(file));const sql=await db.query("SELECT format('ALTER ROLE %I PASSWORD %L',$1::text,$2::text) AS statement",[role,password]);await db.query(sql.rows[0].statement)}await db.query('COMMIT')}catch(e){await db.query('ROLLBACK');throw e}
  stage='migrações';
  for(const file of ['001_foundation.sql','002_auth.sql','003_operations.sql','004_finance.sql','005_relationships.sql','006_staff.sql','007_orders.sql','008_receipts.sql','009_receipt_tickets.sql','010_commercial.sql','011_enrollment.sql','012_storefront.sql'])await db.query(await read('migrations/'+file));
  stage='verificação de acesso';
  for(const [key,expected] of [['APP_DATABASE_URL','adega_app'],['AUTH_DATABASE_URL','adega_auth']]){
   const client=new pg.Client({connectionString:config[key],connectionTimeoutMillis:5000});
   try{await client.connect();const r=await client.query('SELECT current_user AS name,rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user');if(r.rows[0]?.name!==expected||r.rows[0].rolsuper||r.rows[0].rolbypassrls)throw new Error('Unsafe role')}finally{await client.end().catch(()=>{})}
  }
  stage='configuração local';
  const current=await readFile(envPath,'utf8').catch(e=>{if(e.code==='ENOENT')return null;throw e});if(current!==original)throw new Error('Environment changed during setup');
  // Preserve unrelated settings/comments, replace only known keys. Never persist postgres password.
  const keys=new Set(Object.keys(config));
  const retained=(original??'').split(/\r?\n/).filter(line=>{const m=line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/);return !m||!keys.has(m[1])});
  // Only the known generated local format may contain managed keys; reject multiline overrides.
  if(original&&Object.keys(config).some(k=>old[k]!==undefined&&!new RegExp('^'+k+'=[^\\r\\n]*$','m').test(original)))throw new Error('Unsupported environment format');
  const content=retained.join('\n').trimEnd()+'\n'+Object.entries(config).map(([k,v])=>k+'='+v).join('\n')+'\n';
  tmp=new URL('.env.windows-'+secret()+'.tmp',root);await writeFile(tmp,content,{flag:'wx',mode:0o600});await rename(tmp,envPath);tmp=null;
  console.log('Banco configurado. Execute npm run db:windows:owner.');
 }catch(e){console.error('Falha na etapa '+stage+'. Verifique a instalação/senha ou se o banco/papéis já existem. Nenhum dado será apagado. Código: '+(typeof e.code==='string'?e.code:'CONFIG'));process.exitCode=1}
 finally{if(tmp)await unlink(tmp).catch(()=>{});await db.end().catch(()=>{});await maintenance.end().catch(()=>{})}
}
