// Update only the known local database; no deletion, reset, or admin password persistence.
import pg from 'pg';
import {readFile} from 'node:fs/promises';
import {parseEnv} from 'node:util';
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
const root=new URL('../',import.meta.url);
const env=parseEnv(await readFile(new URL('.env',root),'utf8'));
if(env.ADEGA_LOCAL_AUTH!=='1'||!process.stdin.isTTY)throw new Error('Use configuração de desenvolvimento e CMD interativo.');
const app=new URL(env.APP_DATABASE_URL??'');
if(app.hostname!=='127.0.0.1'||app.port!=='5432'||app.pathname!=='/adega_dev'||app.username!=='adega_app')throw new Error('Banco local nativo não reconhecido.');
const rl=createInterface({input:process.stdin,output:new Writable({write(_c,_e,cb){cb()}}),terminal:true});
process.stdout.write('Senha do usuário postgres (da instalação): ');
let pass;try{pass=await rl.question('')}finally{rl.close();process.stdout.write('\n')}
if(!pass)throw new Error('Senha necessária.');
const u=new URL('postgresql://127.0.0.1:5432/adega_dev');u.username='postgres';u.password=pass;
const c=new pg.Client({connectionString:u.toString(),connectionTimeoutMillis:5000});
try{await c.connect();await c.query('SELECT pg_advisory_lock(8390123)');const state=(await c.query("SELECT to_regclass('app.sale') AS sale,to_regclass('app.cash_shift') AS shift,to_regclass('app.expense') AS expense,to_regclass('app.expense_reversal') AS reversal")).rows[0];if(!state.sale)throw new Error('Migração 003 ausente.');if(state.shift&&state.expense&&state.reversal){console.log('Migração 004 já aplicada.')}else{if(state.shift||state.expense||state.reversal)throw new Error('Migração parcial; intervenção necessária.');await c.query(await readFile(new URL('packages/db/migrations/004_finance.sql',root),'utf8'));console.log('Migração financeira aplicada. Dados existentes preservados.')}const next=(await c.query("SELECT to_regclass('app.contact') AS contact,to_regclass('app.sale_reversal') AS reversal")).rows[0];if(next.contact&&next.reversal)console.log('Migração 005 já aplicada.');else{if(next.contact||next.reversal)throw new Error('Migração 005 parcial.');await c.query(await readFile(new URL('packages/db/migrations/005_relationships.sql',root),'utf8'));console.log('Migração 005 aplicada. Dados existentes preservados.')}const staff=(await c.query("SELECT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='app' AND table_name='membership' AND column_name='session_version') AS member,EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='identity' AND table_name='session' AND column_name='membership_version') AS session")).rows[0];if(staff.member&&staff.session)console.log('Migração 006 já aplicada.');else{if(staff.member||staff.session)throw new Error('Migração 006 parcial.');await c.query(await readFile(new URL('packages/db/migrations/006_staff.sql',root),'utf8'));console.log('Migração 006 aplicada. Dados existentes preservados.')}}catch(e){console.error('Atualização interrompida. Nenhum reset será executado. Código: '+(e.code??'CONFIG'));process.exitCode=1}finally{await c.end().catch(()=>{})}
