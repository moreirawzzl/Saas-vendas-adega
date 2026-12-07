import 'server-only';
import {randomUUID} from 'node:crypto';
import {tx,field,id,parseCart,audit,OperationError,type Owner} from './operations';
import {canTransition} from '../../../packages/core/src/orders';
export const channelLabels:Record<string,string>={counter:'Balcão',phone:'Telefone',whatsapp:'WhatsApp (manual)',online:'Online'};
export async function listOrders(a:Owner){return tx(a,async c=>(await c.query(`SELECT o.id,o.status,o.channel,o.note,o.created_at,o.sale_id,c.name AS customer_name,coalesce(sum(i.quantity*i.price_cents),0)::text AS total,coalesce(jsonb_agg(jsonb_build_object('id',i.product_id,'name',i.name_snapshot,'quantity',i.quantity,'price',i.price_cents::text)) FILTER(WHERE i.product_id IS NOT NULL),'[]'::jsonb) AS items FROM app.customer_order o LEFT JOIN app.contact c ON c.tenant_id=o.tenant_id AND c.id=o.customer_id LEFT JOIN app.customer_order_item i ON i.tenant_id=o.tenant_id AND i.order_id=o.id WHERE o.tenant_id=$1 GROUP BY o.tenant_id,o.id,c.name ORDER BY o.created_at DESC LIMIT 100`,[a.tenantId])).rows as {id:string;status:string;channel:string;note:string;created_at:Date;sale_id:string|null;customer_name:string|null;total:string;items:{id:string;name:string;quantity:number;price:string}[]}[])}
export async function createOrder(a:Owner,f:FormData,web=false){
 const lines=parseCart(field(f,'cart')),channel=field(f,'channel'),customer=field(f,'customer'),note=field(f,'note'),key=id(field(f,'requestId'));
 if(!Object.hasOwn(channelLabels,channel)||note.length>400)throw new OperationError('Confira os dados do pedido.');
 return tx(a,async c=>{
 await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[a.tenantId+':order:'+key]);
 if((await c.query('SELECT 1 FROM app.customer_order WHERE tenant_id=$1 AND id=$2',[a.tenantId,key])).rowCount)throw new OperationError('Pedido já registrado. Atualize a página.');
 if(web){
   await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[a.tenantId+':store']);
   const recent=await c.query("SELECT 1 FROM app.customer_order WHERE tenant_id=$1 AND channel='online' AND created_at>now()-interval '1 minute' LIMIT 20",[a.tenantId]);
   if(recent.rows.length>=20)throw new OperationError('Muitos pedidos. Aguarde um minuto.');
 }
 const customerId=customer?id(customer):null;if(customerId&&!(await c.query("SELECT 1 FROM app.contact WHERE tenant_id=$1 AND id=$2 AND kind='customer' AND active",[a.tenantId,customerId])).rowCount)throw new OperationError('Cliente inválido.');
 const products=(await c.query('SELECT id,name,price_cents,on_hand-reserved AS available FROM app.product WHERE tenant_id=$1 AND id=ANY($2::uuid[]) FOR SHARE',[a.tenantId,lines.map(x=>x.id)])).rows;
 if(products.length!==lines.length)throw new OperationError('Produto inexistente.');
 if(web){
   const prices=JSON.parse(field(f,'prices'));
   for(const line of lines){
     const p=products.find(row=>row.id===line.id);
     if(!p||Number(p.available)<line.quantity||String(p.price_cents)!==prices[line.id])throw new OperationError('Preço ou disponibilidade mudou. Atualize a vitrine.');
   }
 }
 await c.query('INSERT INTO app.customer_order(tenant_id,id,actor_id,customer_id,channel,note) VALUES($1,$2,$3,$4,$5,$6)',[a.tenantId,key,a.id,customerId,channel,note]);
 for(const l of lines){const p=products.find(p=>p.id===l.id)!;await c.query('INSERT INTO app.customer_order_item(tenant_id,order_id,product_id,name_snapshot,quantity,price_cents) VALUES($1,$2,$3,$4,$5,$6)',[a.tenantId,key,l.id,p.name,l.quantity,p.price_cents]);}
 await audit(c,a,web?'order.online':'order.create',key);
 });
}
export async function changeOrder(a:Owner,f:FormData){const key=id(field(f,'id')),status=field(f,'status');return tx(a,async c=>{const r=await c.query('SELECT status FROM app.customer_order WHERE tenant_id=$1 AND id=$2 FOR UPDATE',[a.tenantId,key]);if(!r.rowCount||!canTransition(r.rows[0].status,status))throw new OperationError('Alteração de situação inválida.');await c.query('UPDATE app.customer_order SET status=$3,updated_at=now() WHERE tenant_id=$1 AND id=$2',[a.tenantId,key,status]);await audit(c,a,'order.'+status,key);})}
export async function orderForPos(a:Owner,key:string){return tx(a,async c=>{const r=await c.query("SELECT id,customer_id FROM app.customer_order WHERE tenant_id=$1 AND id=$2 AND status='confirmed'",[a.tenantId,id(key)]);if(!r.rowCount)throw new OperationError('Pedido não confirmado ou já encerrado.');const rows=(await c.query('SELECT product_id AS id,quantity::int FROM app.customer_order_item WHERE tenant_id=$1 AND order_id=$2',[a.tenantId,key])).rows as {id:string;quantity:number}[];return {id:key,customer:r.rows[0].customer_id??'',cart:Object.fromEntries(rows.map(x=>[x.id,x.quantity])) as Record<string,number>};})}
