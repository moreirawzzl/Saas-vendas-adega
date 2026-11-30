// Run only after applying migration 001 and provision-auth.sql to a local disposable DB.
import pg from 'pg';
import {readFile} from 'node:fs/promises';
const url=process.env.MIGRATION_DATABASE_URL;
if(!url||process.env.ADEGA_LOCAL_AUTH!=='1')throw new Error('Configure a local development migration database in .env');
const client=new pg.Client({connectionString:url});
try{await client.connect();await client.query(await readFile(new URL('../packages/db/migrations/002_auth.sql',import.meta.url),'utf8'));console.log('Migração de autenticação aplicada.')}finally{await client.end()}
