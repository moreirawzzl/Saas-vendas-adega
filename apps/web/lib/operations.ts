import 'server-only';
import {orderCartMatches} from '../../../packages/core/src/orders';
import {randomUUID,createHash} from 'node:crypto';
import type {PoolClient} from 'pg';
import {redirect} from 'next/navigation';
import {auth} from '../auth';
import {authEnabled,withDb,commercialRequired} from './db';
import {subscriptionAllows,type Subscription} from '../../../packages/core/src/subscription';
import {staffAllows,type StaffAction} from '../../../packages/auth/src/staff-policy';
import {parseHundredths} from '../../../packages/core/src/pricing';
export class OperationError extends Error {}
export async function requireAccess(action:StaffAction){
 if(!authEnabled())redirect('/login');
 const s=await auth();if(!s?.user?.id)redirect('/login');
 if(!staffAllows({role:s.user.role,active:true,canSell:s.user.canSell,canViewOwnSales:s.user.canViewOwnSales},action))redirect('/painel?erro=permissao');
 return s.user;
}
export async function requireOwner(){return requireAccess('owner')}
export type Owner=Awaited<ReturnType<typeof requireOwner>>;
export async function tx<T>(actor:Owner,fn:(c:PoolClient)=>Promise<T>,action:StaffAction='owner'){
 return withDb('business',async c=>{await c.query('BEGIN');try{
 await c.query("SELECT set_config('app.tenant_id',$1,true)",[actor.tenantId]);
 const m=await c.query("SELECT role,active,can_sell,can_view_own_sales,session_version FROM app.membership WHERE tenant_id=$1 AND user_id=$2 FOR SHARE",[actor.tenantId,actor.id]);
 const grant=m.rows[0];if(!grant||grant.session_version!==actor.sessionVersion||!staffAllows({role:grant.role,active:grant.active,canSell:grant.can_sell,canViewOwnSales:grant.can_view_own_sales},action))throw new OperationError('Acesso não autorizado.');
 await c.query('SELECT pg_advisory_xact_lock_shared(hashtextextended($1,0))',[actor.tenantId+':subscription']);
 const plan=(await c.query('SELECT plan,status,valid_until FROM app.subscription WHERE tenant_id=$1',[actor.tenantId])).rows[0] as Subscription|undefined;
 if(!subscriptionAllows(plan,commercialRequired()))throw new OperationError('Acesso comercial indisponível. Contate o suporte.');
 const out=await fn(c);await c.query('COMMIT');return out;
 }catch(e){await c.query('ROLLBACK');throw e}});
}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const field=(f:FormData,k:string)=>{const v=f.get(k);if(typeof v!=='string')throw new OperationError('Preencha os campos corretamente.');return v.trim()};
export function id(v:string){if(!uuid.test(v))throw new OperationError('Identificador inválido.');return v}
function int(v:string,min:bigint,max:bigint){if(!/^-?\d{1,8}$/.test(v))throw new OperationError('Quantidade inválida.');const n=BigInt(v);if(n<min||n>max)throw new OperationError('Quantidade fora dos limites.');return n}
export function cents(v:string){try{const n=parseHundredths(v);if(n>1000000000n)throw Error();return n.toString()}catch{throw new OperationError('Informe um valor monetário válido.');}}
export async function audit(c:PoolClient,a:Owner,action:string,entity:string){await c.query('INSERT INTO app.audit_log(tenant_id,id,actor_id,action,entity_id,correlation_id) VALUES($1,$2,$3,$4,$5,$6)',[a.tenantId,randomUUID(),a.id,action,entity,randomUUID()])}
export type Product={id:string;sku:string;name:string;price_cents:string;cost_cents:string;on_hand:string;reserved:string;min_stock:string;supplier_id:string|null};
export async function products(a:Owner){return tx(a,async c=>(await c.query('SELECT id,sku,name,price_cents,cost_cents,on_hand,reserved,min_stock,supplier_id FROM app.product WHERE tenant_id=$1 ORDER BY name,id LIMIT 500',[a.tenantId])).rows as Product[])}
export async function saveProduct(a:Owner,f:FormData){
 const name=field(f,'name'),sku=field(f,'sku').toUpperCase(),price=cents(field(f,'price')),cost=cents(field(f,'cost')),min=int(field(f,'min'),0n,1000000n).toString();
 if(!name||name.length>120||!sku||sku.length>64)throw new OperationError('Nome ou SKU inválido.');
 const existing=field(f,'id'),supplier=field(f,'supplier');return tx(a,async c=>{const productId=existing?id(existing):randomUUID();const supplierId=supplier?id(supplier):null;if(supplierId&&!(await c.query("SELECT 1 FROM app.contact WHERE tenant_id=$1 AND id=$2 AND kind='supplier' AND (active OR EXISTS(SELECT 1 FROM app.product p WHERE p.tenant_id=$1 AND p.id=$3 AND p.supplier_id=$2))",[a.tenantId,supplierId,productId])).rowCount)throw new OperationError('Fornecedor inválido ou inativo.');
 if(existing){const r=await c.query('UPDATE app.product SET name=$1,price_cents=$2,cost_cents=$3,min_stock=$4,supplier_id=$7 WHERE tenant_id=$5 AND id=$6',[name,price,cost,min,a.tenantId,productId,supplierId]);if(!r.rowCount)throw new OperationError('Produto não encontrado.')}
 else await c.query('INSERT INTO app.product(tenant_id,id,sku,name,price_cents,cost_cents,min_stock,supplier_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[a.tenantId,productId,sku,name,price,cost,min,supplierId]);
 await audit(c,a,existing?'product.update':'product.create',productId);
 });
}
export async function adjustStock(a:Owner,f:FormData){
 const productId=id(field(f,'id')),delta=int(field(f,'delta'),-1000000n,1000000n),reason=field(f,'reason');if(delta===0n||reason.length<3||reason.length>180)throw new OperationError('Informe uma quantidade e um motivo válido.');
 return tx(a,async c=>{
 const r=await c.query('UPDATE app.product SET on_hand=on_hand+$1 WHERE tenant_id=$2 AND id=$3 AND on_hand+$1>=reserved AND on_hand+$1<=1000000000 RETURNING on_hand',[delta.toString(),a.tenantId,productId]);if(!r.rowCount)throw new OperationError('Saldo insuficiente ou produto inexistente.');
 await c.query('INSERT INTO app.stock_ledger(tenant_id,id,product_id,delta,reason,actor_id) VALUES($1,$2,$3,$4,$5,$6)',[a.tenantId,randomUUID(),productId,delta.toString(),reason,a.id]);await audit(c,a,'stock.adjust',productId);
 });
}
export type CartLine={id:string;quantity:number};
export function parseCart(raw:string):CartLine[]{
 if(raw.length>20000)throw new OperationError('Carrinho muito grande.');let value:unknown;try{value=JSON.parse(raw)}catch{throw new OperationError('Carrinho inválido.')}
 if(!Array.isArray(value)||!value.length||value.length>50)throw new OperationError('Adicione de 1 a 50 produtos.');
 const seen=new Set<string>();const lines:CartLine[]=[];
 for(const row of value){if(!row||typeof row.id!=='string'||!uuid.test(row.id)||!Number.isSafeInteger(row.quantity)||row.quantity<1||row.quantity>1000000||seen.has(row.id))throw new OperationError('Item inválido ou duplicado.');seen.add(row.id);lines.push({id:row.id,quantity:row.quantity});}
 return lines.sort((x,y)=>x.id.localeCompare(y.id));
}
export async function registerSale(a:Owner,f:FormData){
 const lines=parseCart(field(f,'cart')),saleId=id(field(f,'requestId')),payment=field(f,'payment');
 if(!['cash','pix','debit','credit'].includes(payment)||field(f,'confirmed')!=='yes')throw new OperationError('Confirme o recebimento presencial antes de lançar a venda.');
 const expectedTotal=field(f,'expectedTotal');if(!/^\d{1,19}$/.test(expectedTotal))throw new OperationError('Total inválido.');
 const customer=field(f,'customer'),customerId=customer?id(customer):null;
 const orderRaw=f.get('orderId'),orderId=typeof orderRaw==='string'&&orderRaw?id(orderRaw):null;
 const hash=createHash('sha256').update(JSON.stringify({lines,payment,expectedTotal,customerId,...(orderId?{orderId}:{})})).digest('hex');
 return tx(a,async c=>{
 // Serialize identical requests; row locks below serialize competing stock updates.
 await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",[a.tenantId+':'+saleId]);
 const duplicate=await c.query('SELECT request_hash,actor_id FROM app.sale WHERE tenant_id=$1 AND id=$2',[a.tenantId,saleId]);
 if(duplicate.rowCount){if(duplicate.rows[0].request_hash!==hash||duplicate.rows[0].actor_id!==a.id)throw new OperationError('Identificador de venda já utilizado.');return saleId;}
 if(orderId){if(a.role!=='owner')throw new OperationError('Somente o proprietário finaliza pedidos.');const o=await c.query('SELECT status,customer_id FROM app.customer_order WHERE tenant_id=$1 AND id=$2 FOR UPDATE',[a.tenantId,orderId]);const row=o.rows[0];if(!row||row.status!=='confirmed'||row.customer_id!==customerId)throw new OperationError('Pedido inválido ou já encerrado.');const original=(await c.query('SELECT product_id AS id,quantity::int FROM app.customer_order_item WHERE tenant_id=$1 AND order_id=$2',[a.tenantId,orderId])).rows;if(!orderCartMatches(original,lines))throw new OperationError('O carrinho deve corresponder ao pedido confirmado.');}
 await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",[a.tenantId+':cash-shift']);
 const shift=await c.query('SELECT id FROM app.cash_shift WHERE tenant_id=$1 AND closed_at IS NULL',[a.tenantId]);
 if(!shift.rowCount)throw new OperationError('Abra o caixa antes de registrar vendas.');
 const shiftId=shift.rows[0].id;
 if(customerId&&!(await c.query("SELECT 1 FROM app.contact WHERE tenant_id=$1 AND id=$2 AND kind='customer' AND active",[a.tenantId,customerId])).rowCount)throw new OperationError('Cliente inválido ou inativo.');
 const r=await c.query('SELECT id,name,price_cents,cost_cents,on_hand,reserved FROM app.product WHERE tenant_id=$1 AND id=ANY($2::uuid[]) ORDER BY id FOR UPDATE',[a.tenantId,lines.map(x=>x.id)]);
 if(r.rows.length!==lines.length)throw new OperationError('Produto inexistente.');
 const byId=new Map(r.rows.map(p=>[p.id,p]));let total=0n,cost=0n;
 for(const line of lines){const p=byId.get(line.id),q=BigInt(line.quantity);if(BigInt(p.on_hand)-BigInt(p.reserved)<q)throw new OperationError('Estoque insuficiente: '+p.name);total+=BigInt(p.price_cents)*q;cost+=BigInt(p.cost_cents)*q;}
 if(total!==BigInt(expectedTotal))throw new OperationError('O preço mudou. Atualize a página e confira o total antes de registrar.');
 await c.query('INSERT INTO app.sale(tenant_id,id,actor_id,request_hash,payment_method,total_cents,cost_cents,cash_shift_id,customer_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[a.tenantId,saleId,a.id,hash,payment,total.toString(),cost.toString(),shiftId,customerId]);
 for(const line of lines){const p=byId.get(line.id);await c.query('INSERT INTO app.sale_item(tenant_id,sale_id,product_id,name_snapshot,quantity,unit_price_cents,unit_cost_cents) VALUES($1,$2,$3,$4,$5,$6,$7)',[a.tenantId,saleId,line.id,p.name,line.quantity,p.price_cents,p.cost_cents]);const changed=await c.query('UPDATE app.product SET on_hand=on_hand-$1 WHERE tenant_id=$2 AND id=$3 AND on_hand-reserved >= $1',[line.quantity,a.tenantId,line.id]);if(changed.rowCount!==1)throw new OperationError('Estoque insuficiente.');await c.query("INSERT INTO app.stock_ledger(tenant_id,id,product_id,delta,reason,actor_id,sale_id) VALUES($1,$2,$3,$4,'Venda presencial',$5,$6)",[a.tenantId,randomUUID(),line.id,-line.quantity,a.id,saleId]);}
 if(orderId){await c.query("UPDATE app.customer_order SET status='completed',sale_id=$3,updated_at=now() WHERE tenant_id=$1 AND id=$2",[a.tenantId,orderId,saleId]);await audit(c,a,'order.complete',orderId);}
 await c.query('UPDATE app.receipt_photo SET sale_id=$2 WHERE tenant_id=$1 AND request_id=$2 AND actor_id=$3',[a.tenantId,saleId,a.id]);
 await c.query('DELETE FROM app.receipt_ticket WHERE tenant_id=$1 AND request_id=$2 AND actor_id=$3',[a.tenantId,saleId,a.id]);
 await audit(c,a,'sale.record',saleId);
 await c.query("INSERT INTO app.outbox_event(tenant_id,id,event_type,payload) VALUES($1,$2,'sale.recorded',$3::jsonb)",[a.tenantId,randomUUID(),JSON.stringify({saleId})]);
 return saleId;
 },'sell');
}
export async function dashboard(a:Owner){return tx(a,async c=>{
 const s=await c.query("SELECT count(*)::int AS sales,coalesce(sum(total_cents),0)::text AS total,coalesce(sum(total_cents-cost_cents),0)::text AS gross FROM app.sale s WHERE tenant_id=$1 AND NOT EXISTS(SELECT 1 FROM app.sale_reversal r WHERE r.tenant_id=s.tenant_id AND r.sale_id=s.id) AND created_at >= date_trunc('day',now() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo'",[a.tenantId]);
 const p=await c.query('SELECT count(*)::int AS products,count(*) FILTER(WHERE on_hand-reserved<=min_stock)::int AS low FROM app.product WHERE tenant_id=$1',[a.tenantId]);return {...s.rows[0],...p.rows[0]} as {sales:number;total:string;gross:string;products:number;low:number};
 })}
export async function history(a:Owner){return tx(a,async c=>(await c.query('SELECT s.id,s.created_at,s.payment_method,s.total_cents,s.cost_cents,c.name AS customer_name,r.reason AS reversal_reason,coalesce(sh.closed_at IS NULL AND sh.id IS NOT NULL,false) AS can_reverse FROM app.sale s LEFT JOIN app.contact c ON c.tenant_id=s.tenant_id AND c.id=s.customer_id LEFT JOIN app.sale_reversal r ON r.tenant_id=s.tenant_id AND r.sale_id=s.id LEFT JOIN app.cash_shift sh ON sh.tenant_id=s.tenant_id AND sh.id=s.cash_shift_id WHERE s.tenant_id=$1 ORDER BY s.created_at DESC,s.id LIMIT 100',[a.tenantId])).rows as {id:string;created_at:Date;payment_method:string;total_cents:string;cost_cents:string;customer_name:string|null;reversal_reason:string|null;can_reverse:boolean}[])}
export async function movements(a:Owner){return tx(a,async c=>(await c.query('SELECT l.id,p.name,l.delta,l.reason,l.created_at FROM app.stock_ledger l JOIN app.product p ON p.tenant_id=l.tenant_id AND p.id=l.product_id WHERE l.tenant_id=$1 ORDER BY l.created_at DESC,l.id LIMIT 100',[a.tenantId])).rows as {id:string;name:string;delta:string;reason:string;created_at:Date}[])}

export async function revenueWeek(a:Owner){return tx(a,async c=>(await c.query(`WITH days AS (SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date - n AS day FROM generate_series(6,0,-1) n) SELECT to_char(d.day,'DD/MM') AS label,coalesce(sum(s.total_cents),0)::text AS cents FROM days d LEFT JOIN app.sale s ON s.tenant_id=$1 AND NOT EXISTS(SELECT 1 FROM app.sale_reversal r WHERE r.tenant_id=s.tenant_id AND r.sale_id=s.id) AND s.created_at>=d.day::timestamp AT TIME ZONE 'America/Sao_Paulo' AND s.created_at<(d.day+1)::timestamp AT TIME ZONE 'America/Sao_Paulo' GROUP BY d.day ORDER BY d.day`,[a.tenantId])).rows as {label:string;cents:string}[])}
