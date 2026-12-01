// Only start against a separately provisioned, TLS-verified database.
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {releaseConfig} from '../apps/web/lib/release-config.mjs';
import pg from 'pg';
const cfg=releaseConfig(process.env);if(!cfg.ok){console.error('Configuração de release inválida: '+cfg.errors.join(', '));process.exit(1)}
for(const [key,expected] of [['AUTH_DATABASE_URL','adega_auth'],['APP_DATABASE_URL','adega_app']]){
 const client=new pg.Client({connectionString:process.env[key],connectionTimeoutMillis:5000,statement_timeout:5000});
 try{await client.connect();const r=(await client.query('SELECT current_user AS name,rolsuper,rolbypassrls,rolcreaterole,rolcreatedb FROM pg_roles WHERE rolname=current_user')).rows[0];if(r?.name!==expected||r.rolsuper||r.rolbypassrls||r.rolcreaterole||r.rolcreatedb)throw Error('unsafe role');const tls=(await client.query('SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()')).rows[0];if(!tls?.ssl)throw Error('TLS required');if(expected==='adega_auth'){await client.query('SELECT 1 FROM identity.session LIMIT 0');await client.query("SELECT * FROM identity.enrollment_details('') LIMIT 0");}else{await client.query('SELECT 1 FROM app.subscription LIMIT 0');await client.query('SELECT 1 FROM app.receipt_ticket LIMIT 0');const rls=(await client.query("SELECT count(*)::int AS unsafe FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='app' AND c.relkind='r' AND (NOT c.relrowsecurity OR NOT c.relforcerowsecurity OR c.relowner=(SELECT oid FROM pg_roles WHERE rolname=current_user))")).rows[0];if(rls.unsafe)throw Error('RLS required');}
 }catch{console.error('Banco de release indisponível ou inseguro: '+expected);process.exitCode=1;break}finally{await client.end().catch(()=>{})}
}
if(process.exitCode)process.exit(process.exitCode);
const port=process.env.PORT??'3000';if(!/^\d{1,5}$/.test(port)||Number(port)<1||Number(port)>65535)throw Error('PORT inválida.');
const root=fileURLToPath(new URL('../',import.meta.url));
const child=spawn(process.execPath,[fileURLToPath(new URL('../node_modules/next/dist/bin/next',import.meta.url)),'start','apps/web','--hostname','0.0.0.0','--port',port],{cwd:root,env:{...process.env,NODE_ENV:'production'},stdio:'inherit'});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>child.kill(signal));
child.on('error',()=>{process.exitCode=1});child.on('exit',code=>{process.exitCode=code??1});
