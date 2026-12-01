import pg from 'pg';
import {readFile} from 'node:fs/promises';
if(process.env.ADEGA_LOCAL_AUTH!=='1')throw new Error('Local setup only');
function localUrl(key,role){const u=new URL(process.env[key]??'');if(u.hostname!=='127.0.0.1'||u.port!=='54329'||u.pathname!=='/adega_dev'||u.username!==role||!(/^[a-f0-9]{64}$/.test(u.password)))throw new Error('Unexpected local DB configuration');return u}
const admin=localUrl('MIGRATION_DATABASE_URL','adega_local_admin');const roles=[['adega_app',localUrl('APP_DATABASE_URL','adega_app')],['adega_auth',localUrl('AUTH_DATABASE_URL','adega_auth')]];
const c=new pg.Client({connectionString:admin.toString(),connectionTimeoutMillis:5000});
const read=p=>readFile(new URL('../packages/db/'+p,import.meta.url),'utf8');
try{await c.connect();await c.query('SELECT pg_advisory_lock(8390123)');const state=await c.query("SELECT to_regnamespace('app') AS app, to_regnamespace('identity') AS identity");if(state.rows[0].app||state.rows[0].identity)throw new Error('Database already has schemas; setup refuses to overwrite them. Use documented manual migration for existing DB.');
 for(const [role,url] of roles){const found=await c.query('SELECT 1 FROM pg_roles WHERE rolname=$1',[role]);if(found.rowCount)throw new Error('Role already exists; refusing to modify it.');}
 for(const [role,url] of roles){await c.query(await read(role==='adega_app'?'provision.sql':'provision-auth.sql'));const statement=await c.query("SELECT format('ALTER ROLE %I PASSWORD %L',$1::text,$2::text) AS sql",[role,url.password]);await c.query(statement.rows[0].sql)}
 await c.query(await read('migrations/001_foundation.sql'));await c.query(await read('migrations/002_auth.sql'));await c.query(await read('migrations/003_operations.sql'));await c.query(await read('migrations/004_finance.sql'));await c.query(await read('migrations/005_relationships.sql'));await c.query(await read('migrations/006_staff.sql'));await c.query(await read('migrations/007_orders.sql'));await c.query(await read('migrations/008_receipts.sql'));await c.query(await read('migrations/009_receipt_tickets.sql'));console.log('Banco local inicializado. Execute npm run db:owner.');
}catch(e){console.error('Falha na inicialização local. Confira se o Docker está ativo e se o banco está vazio; nenhuma tentativa de apagar dados será feita.');process.exitCode=1}finally{await c.end().catch(()=>{})}
