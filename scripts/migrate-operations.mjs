import pg from 'pg';
import {readFile} from 'node:fs/promises';
if(process.env.ADEGA_LOCAL_AUTH!=='1'||!process.env.MIGRATION_DATABASE_URL)throw new Error('Configure o banco local de desenvolvimento.');
const c=new pg.Client({connectionString:process.env.MIGRATION_DATABASE_URL});
try{await c.connect();await c.query('SELECT pg_advisory_lock(8390123)');const r=await c.query("SELECT to_regclass('app.sale') AS sale,to_regclass('identity.account') AS account");if(!r.rows[0].account)throw new Error('Aplique a migração de autenticação primeiro.');if(r.rows[0].sale){console.log('Migração 003 já aplicada; nenhuma alteração.')}else{await c.query(await readFile(new URL('../packages/db/migrations/003_operations.sql',import.meta.url),'utf8'));console.log('Migração operacional aplicada.')}}finally{await c.end()}
