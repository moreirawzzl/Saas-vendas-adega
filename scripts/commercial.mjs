// Assisted commercial administration. Never expose migration credentials to the web process.
import pg from 'pg';
import {createInterface} from 'node:readline/promises';
if(!process.stdin.isTTY||!process.env.MIGRATION_DATABASE_URL)throw Error('Use terminal administrativo e MIGRATION_DATABASE_URL temporária.');
const mode=process.argv[2];
if(!['list','set'].includes(mode))throw Error('Use list ou set.');
const rl=createInterface({input:process.stdin,output:process.stdout});
const c=new pg.Client({connectionString:process.env.MIGRATION_DATABASE_URL,connectionTimeoutMillis:5000});
try{
 await c.connect();
 const role=(await c.query('SELECT current_user AS name,rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user')).rows[0];
 if(!role||['adega_app','adega_auth'].includes(role.name)||!(role.rolsuper||role.rolbypassrls))throw Error('Papel administrativo separado necessário.');
 if(mode==='list'){const r=await c.query('SELECT t.slug,t.name,s.plan,s.status,s.valid_until FROM app.tenant t LEFT JOIN app.subscription s ON t.id=s.tenant_id ORDER BY t.slug LIMIT 500');console.table(r.rows);}
 else{
 const slug=(await rl.question('Identificador da adega: ')).trim().toLowerCase(),plan=(await rl.question('Plano (trial/standard/professional): ')).trim(),status=(await rl.question('Situação (active/suspended/cancelled): ')).trim(),until=(await rl.question('Validade exclusiva (AAAA-MM-DD, horário de Brasília): ')).trim(),reason=(await rl.question('Motivo administrativo: ')).trim();
 if(!/^[a-z0-9][a-z0-9-]{1,62}$/.test(slug)||!['trial','standard','professional'].includes(plan)||!['active','suspended','cancelled'].includes(status)||!/^\d{4}-\d{2}-\d{2}$/.test(until)||reason.length<3||reason.length>200)throw Error('Dados inválidos.');
 if((await rl.question('Confirme o identificador para alterar o acesso: ')).trim()!==slug)throw Error('Operação cancelada.');
 await c.query('BEGIN');try{
 const t=(await c.query('SELECT id FROM app.tenant WHERE slug=$1',[slug])).rows[0];if(!t)throw Error('Adega inexistente.');
 await c.query("SELECT set_config('app.tenant_id',$1,true)",[t.id]);
 await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[t.id+':subscription']);
 const values=[t.id,plan,status,until];
 await c.query("INSERT INTO app.subscription(tenant_id,plan,status,valid_until) VALUES($1,$2,$3,$4::date::timestamp AT TIME ZONE 'America/Sao_Paulo') ON CONFLICT(tenant_id) DO UPDATE SET plan=excluded.plan,status=excluded.status,valid_until=excluded.valid_until,updated_at=now()",values);
 await c.query("INSERT INTO app.subscription_event(tenant_id,plan,status,valid_until,reason) VALUES($1,$2,$3,$4::date::timestamp AT TIME ZONE 'America/Sao_Paulo',$5)",[...values,reason]);
 await c.query('COMMIT');console.log('Acesso comercial atualizado. Nenhuma cobrança realizada.');
 }catch(e){await c.query('ROLLBACK');throw e}
 }
}catch(e){console.error('Operação não concluída. Confira a configuração e os dados.');process.exitCode=1}finally{rl.close();await c.end().catch(()=>{})}
