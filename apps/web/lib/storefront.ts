import 'server-only';
import {randomUUID,createHash} from 'node:crypto';
import type {PoolClient} from 'pg';
import {authEnabled,withDb,commercialRequired} from './db';
import {subscriptionAllows,type Subscription} from '../../../packages/core/src/subscription';
import {tx,audit,field,id,parseCart,OperationError,type Owner} from './operations';

export type StoreItem={id:string;name:string;price_cents:string;available:number};
const slugPattern=/^[a-z0-9][a-z0-9-]{0,79}$/;
export async function storefrontSettings(a:Owner){return tx(a,async c=>{
 const row=(await c.query('SELECT t.slug,t.name,coalesce(s.enabled,false) AS enabled FROM app.tenant t LEFT JOIN app.storefront s ON s.tenant_id=t.id WHERE t.id=$1',[a.tenantId])).rows[0];
 return row as {slug:string;name:string;enabled:boolean};
})}
export async function setStorefront(a:Owner,enabled:boolean){return tx(a,async c=>{
 const t=(await c.query('SELECT slug FROM app.tenant WHERE id=$1',[a.tenantId])).rows[0];
 if(!t||!slugPattern.test(t.slug))throw new OperationError('Identificador da adega incompatível com loja pública.');
 await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[a.tenantId+':storefront']);
 await c.query('INSERT INTO app.storefront(tenant_id,slug,enabled) VALUES($1,$2,$3) ON CONFLICT(tenant_id) DO UPDATE SET enabled=excluded.enabled',[a.tenantId,t.slug,enabled]);
 await audit(c,a,enabled?'storefront.enable':'storefront.disable',a.tenantId);
})}
async function publicTx<T>(slug:string,write:boolean,fn:(c:PoolClient,tenant:string,name:string)=>Promise<T>):Promise<T|null>{
 if(!authEnabled()||!slugPattern.test(slug))return null;
 return withDb('business',async c=>{await c.query('BEGIN');try{
 // Resolve only explicitly enabled public shops, then establish scoped context.
 const found=(await c.query('SELECT tenant_id FROM app.storefront WHERE slug=$1 AND enabled',[slug])).rows[0];
 if(!found){await c.query('ROLLBACK');return null}
 const tenant:string=found.tenant_id;
 await c.query("SELECT set_config('app.tenant_id',$1,true)",[tenant]);
 await c.query('SELECT pg_advisory_xact_lock_shared(hashtextextended($1,0))',[tenant+':subscription']);
 await c.query(write?'SELECT pg_advisory_xact_lock(hashtextextended($1,0))':'SELECT pg_advisory_xact_lock_shared(hashtextextended($1,0))',[tenant+':storefront']);
 const store=(await c.query('SELECT t.name FROM app.storefront s JOIN app.tenant t ON t.id=s.tenant_id WHERE s.tenant_id=$1 AND s.slug=$2 AND s.enabled',[tenant,slug])).rows[0];
 const plan=(await c.query('SELECT plan,status,valid_until FROM app.subscription WHERE tenant_id=$1',[tenant])).rows[0] as Subscription|undefined;
 if(!store||!subscriptionAllows(plan,commercialRequired())){await c.query('ROLLBACK');return null}
 const result=await fn(c,tenant,store.name);await c.query('COMMIT');return result;
 }catch(e){await c.query('ROLLBACK');throw e}});
}
export async function publicCatalog(slug:string){return publicTx(slug,false,async(c,t,name)=>({name,items:(await c.query('SELECT id,name,price_cents,least(on_hand-reserved,99)::int AS available FROM app.product WHERE tenant_id=$1 AND on_hand>reserved ORDER BY name,id LIMIT 500',[t])).rows as StoreItem[]}))}
export async function publicOrder(slug:string,f:FormData){
 const key=id(field(f,'requestId')),lines=parseCart(field(f,'cart')),name=field(f,'name'),phone=field(f,'phone').replace(/\D/g,''),mode=field(f,'mode'),address=field(f,'address'),payment=field(f,'payment'),expected=field(f,'expectedTotal');
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key)||name.length<2||name.length>120||!/^\d{10,13}$/.test(phone)||!['pickup','delivery'].includes(mode)||!['pix','cash','card'].includes(payment)||address.length>180||(mode==='delivery'&&address.length<8)||field(f,'adult')!=='yes'||field(f,'consent')!=='yes'||!/^[0-9]{1,18}$/.test(expected)||lines.some(l=>l.quantity>99)||lines.reduce((n,l)=>n+l.quantity,0)>200)throw new OperationError('Confira contato, idade, entrega, pagamento e quantidades.');
 const hash=createHash('sha256').update(JSON.stringify({lines,name,phone,mode,address,payment,expected})).digest('hex');
 return publicTx(slug,true,async(c,t)=>{
 const prior=(await c.query('SELECT public_request_hash FROM app.customer_order WHERE tenant_id=$1 AND id=$2',[t,key])).rows[0];
 if(prior){if(prior.public_request_hash!==hash)throw new OperationError('Pedido já utilizado. Atualize a loja.');return key}
 const rates=(await c.query("SELECT count(*)::int AS total,count(*) FILTER(WHERE c.phone=$2)::int AS phone FROM app.customer_order o JOIN app.contact c ON c.tenant_id=o.tenant_id AND c.id=o.customer_id WHERE o.tenant_id=$1 AND o.public_request_hash IS NOT NULL AND o.created_at>now()-interval '10 minutes'",[t,phone])).rows[0];
 if(rates.total>=60||rates.phone>=3)throw new OperationError('Muitas solicitações. Aguarde alguns minutos ou contate a loja.');
 const products=(await c.query('SELECT id,name,price_cents,on_hand,reserved FROM app.product WHERE tenant_id=$1 AND id=ANY($2::uuid[]) ORDER BY id FOR SHARE',[t,lines.map(l=>l.id)])).rows;
 if(products.length!==lines.length)throw new OperationError('Produto indisponível. Atualize o catálogo.');
 let total=0n;
 for(const l of lines){const p=products.find(p=>p.id===l.id)!;if(BigInt(p.on_hand)-BigInt(p.reserved)<BigInt(l.quantity))throw new OperationError('Estoque insuficiente. Atualize o catálogo.');total+=BigInt(p.price_cents)*BigInt(l.quantity)}
 if(total!==BigInt(expected))throw new OperationError('O preço mudou. Atualize a loja e confira o total.');
 const customer=randomUUID();
 await c.query("INSERT INTO app.contact(tenant_id,id,kind,name,phone) VALUES($1,$2,'customer',$3,$4)",[t,customer,name,phone]);
 const note='Loja virtual · '+(mode==='pickup'?'Retirada':'Entrega (frete a combinar): '+address)+' · Preferência: '+(payment==='pix'?'Pix':payment==='cash'?'Dinheiro':'Cartão')+' · Telefone: '+phone;
 await c.query("INSERT INTO app.customer_order(tenant_id,id,customer_id,channel,note,public_request_hash) VALUES($1,$2,$3,'online',$4,$5)",[t,key,customer,note,hash]);
 for(const l of lines){const p=products.find(p=>p.id===l.id)!;await c.query('INSERT INTO app.customer_order_item(tenant_id,order_id,product_id,name_snapshot,quantity,price_cents) VALUES($1,$2,$3,$4,$5,$6)',[t,key,l.id,p.name,l.quantity,p.price_cents])}
 await c.query("INSERT INTO app.outbox_event(tenant_id,id,event_type,payload) VALUES($1,$2,'order.online.created',$3::jsonb)",[t,randomUUID(),JSON.stringify({orderId:key})]);
 return key;
 })
}
export async function publicOrderStatus(slug:string,key:string){
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key))return null;
 return publicTx(slug,false,async(c,t,name)=>{const row=(await c.query('SELECT status FROM app.customer_order WHERE tenant_id=$1 AND id=$2 AND public_request_hash IS NOT NULL',[t,key])).rows[0];return row?{name,status:String(row.status)}:null})
}
