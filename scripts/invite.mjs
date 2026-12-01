// Assisted enrollment. The customer chooses their own password and authenticator.
import pg from 'pg';
import {randomUUID,randomBytes} from 'node:crypto';
import {createInterface} from 'node:readline/promises';
import {newSecret,encryptTotp,digest,normalizeLogin} from '../packages/auth/src/credentials.mjs';
if(!process.stdin.isTTY||!process.env.MIGRATION_DATABASE_URL||!/^[a-f0-9]{64}$/i.test(process.env.ADEGA_TOTP_KEY??''))throw Error('Use terminal administrativo privado, URL temporária e chave TOTP do ambiente.');
const mode=process.argv[2];if(!['owner','seller','revoke'].includes(mode))throw Error('Use owner, seller ou revoke.');
const rl=createInterface({input:process.stdin,output:process.stdout}),c=new pg.Client({connectionString:process.env.MIGRATION_DATABASE_URL,connectionTimeoutMillis:5000});
try{
 const slug=await rl.question('Identificador da adega: '),email=await rl.question('E-mail do convidado: '),login=normalizeLogin(slug,email);if(!login)throw Error('Dados inválidos.');
 const name=mode==='revoke'?'':(await rl.question('Nome do convidado: ')).trim();
 const store=mode==='owner'?(await rl.question('Nome da nova adega: ')).trim():'';
 const validity=mode==='owner'?(await rl.question('Validade exclusiva do plano inicial (AAAA-MM-DD): ')).trim():'';
 const origin=new URL(process.env.AUTH_URL??'http://localhost:3000');
 if(mode!=='revoke'&&(name.length<2||name.length>120||origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash||!(origin.protocol==='https:'||origin.protocol==='http:'&&['localhost','127.0.0.1'].includes(origin.hostname))))throw Error('Configuração inválida.');
 if(mode==='owner'&&(store.length<2||store.length>120||!/^\d{4}-\d{2}-\d{2}$/.test(validity)))throw Error('Dados da adega inválidos.');
 if((await rl.question('Confirme o identificador: ')).trim()!==login.tenant)throw Error('Cancelado.');
 await c.connect();const role=(await c.query('SELECT current_user AS name,rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user')).rows[0];if(!role||['adega_app','adega_auth'].includes(role.name)||!(role.rolsuper||role.rolbypassrls))throw Error('Papel administrativo separado necessário.');
 await c.query('BEGIN');let token;
 try{
 await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['invite:'+login.tenant]);
 let tenant=(await c.query('SELECT id FROM app.tenant WHERE slug=$1',[login.tenant])).rows[0]?.id;
 if(mode==='owner'&&!tenant){tenant=randomUUID();await c.query("SELECT set_config('app.tenant_id',$1,true)",[tenant]);await c.query('INSERT INTO app.tenant(id,slug,name) VALUES($1,$2,$3)',[tenant,login.tenant,store]);await c.query("INSERT INTO app.subscription(tenant_id,plan,status,valid_until) VALUES($1,'trial','active',$2::date::timestamp AT TIME ZONE 'America/Sao_Paulo')",[tenant,validity]);await c.query("INSERT INTO app.subscription_event(tenant_id,plan,status,valid_until,reason) SELECT tenant_id,plan,status,valid_until,'Ativação assistida' FROM app.subscription WHERE tenant_id=$1",[tenant]);}
 if(!tenant)throw Error('Adega não encontrada.');await c.query("SELECT set_config('app.tenant_id',$1,true)",[tenant]);
 await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[tenant+':enrollment']);
 await c.query("UPDATE identity.enrollment SET revoked_at=now(),totp_encrypted='' WHERE tenant_id=$1 AND email=$2 AND consumed_at IS NULL AND revoked_at IS NULL",[tenant,login.email]);
 if(mode!=='revoke'){
 const active=(await c.query("SELECT 1 FROM app.subscription WHERE tenant_id=$1 AND status='active' AND valid_until>now()",[tenant])).rowCount;if(!active)throw Error('Plano indisponível.');
 const owner=(await c.query("SELECT 1 FROM app.membership WHERE tenant_id=$1 AND role='owner'",[tenant])).rowCount;
 if((mode==='owner'&&owner)||(mode==='seller'&&!owner))throw Error('Proprietário incompatível.');
 if((await c.query('SELECT 1 FROM identity.account WHERE tenant_id=$1 AND email=$2',[tenant,login.email])).rowCount)throw Error('Conta existente.');
 const account=randomUUID();token=randomBytes(32).toString('base64url');
 await c.query("INSERT INTO identity.enrollment(token_hash,tenant_id,account_id,membership_id,tenant_slug,email,display_name,role,totp_encrypted,expires_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,now()+interval '24 hours')",[digest(token),tenant,account,randomUUID(),login.tenant,login.email,name,mode,encryptTotp(newSecret(),process.env.ADEGA_TOTP_KEY,account)]);
 }
 await c.query('COMMIT');
 }catch(e){await c.query('ROLLBACK');throw e}
 if(token)console.log('Convite privado, válido por 24h e uso único: '+new URL('/ativar?convite='+token,origin).href);else console.log('Convites pendentes revogados.');
}catch(e){console.error('Não foi possível concluir. Confira dados, plano e ambiente.');process.exitCode=1}finally{rl.close();await c.end().catch(()=>{})}
