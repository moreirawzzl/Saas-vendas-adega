import 'server-only';
import {randomUUID} from 'node:crypto';
import {tx,field,id,audit,OperationError,type Owner} from './operations';
export async function reverseSale(a:Owner,f:FormData){
 const saleId=id(field(f,'id')),reason=field(f,'reason');
 if(reason.length<3||reason.length>180||field(f,'confirmed')!=='yes')throw new OperationError('Informe o motivo e confirme a devolução integral do pagamento e dos produtos.');
 return tx(a,async c=>{
 await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",[a.tenantId+':cash-shift']);
 const s=(await c.query("SELECT id,cash_shift_id,payment_method,total_cents FROM app.sale WHERE tenant_id=$1 AND id=$2",[a.tenantId,saleId])).rows[0];
 if(!s)throw new OperationError('Venda não encontrada.');
 if((await c.query('SELECT 1 FROM app.sale_reversal WHERE tenant_id=$1 AND sale_id=$2',[a.tenantId,saleId])).rowCount)return;
 const shift=(await c.query('SELECT id,opening_cents FROM app.cash_shift WHERE tenant_id=$1 AND closed_at IS NULL',[a.tenantId])).rows[0];
 if(!shift||s.cash_shift_id!==shift.id)throw new OperationError('Só é possível estornar uma venda do caixa atualmente aberto.');
 if(s.payment_method==='cash'){
 const available=(await c.query(`SELECT $3::bigint+coalesce((SELECT sum(s.total_cents) FROM app.sale s WHERE s.tenant_id=$1 AND s.cash_shift_id=$2 AND s.payment_method='cash' AND NOT EXISTS(SELECT 1 FROM app.sale_reversal r WHERE r.tenant_id=s.tenant_id AND r.sale_id=s.id)),0)-coalesce((SELECT sum(e.amount_cents) FROM app.expense e WHERE e.tenant_id=$1 AND e.cash_shift_id=$2 AND NOT EXISTS(SELECT 1 FROM app.expense_reversal r WHERE r.tenant_id=e.tenant_id AND r.expense_id=e.id)),0) AS balance`,[a.tenantId,shift.id,shift.opening_cents])).rows[0].balance;
 if(BigInt(available)<BigInt(s.total_cents))throw new OperationError('Saldo físico insuficiente para devolução.');
 }
 const lines=(await c.query('SELECT product_id,quantity FROM app.sale_item WHERE tenant_id=$1 AND sale_id=$2 ORDER BY product_id',[a.tenantId,saleId])).rows;
 if(!lines.length)throw new OperationError('Venda sem itens; não é possível estornar.');
 for(const line of lines){
 const updated=await c.query('UPDATE app.product SET on_hand=on_hand+$1 WHERE tenant_id=$2 AND id=$3 AND on_hand+$1<=1000000000',[line.quantity,a.tenantId,line.product_id]);if(updated.rowCount!==1)throw new OperationError('Não foi possível devolver o estoque.');
 await c.query("INSERT INTO app.stock_ledger(tenant_id,id,product_id,delta,reason,actor_id,sale_id) VALUES($1,$2,$3,$4,'Estorno integral de venda',$5,$6)",[a.tenantId,randomUUID(),line.product_id,line.quantity,a.id,saleId]);
 }
 await c.query('INSERT INTO app.sale_reversal(tenant_id,sale_id,actor_id,reason) VALUES($1,$2,$3,$4)',[a.tenantId,saleId,a.id,reason]);
 await audit(c,a,'sale.reverse',saleId);
 await c.query("INSERT INTO app.outbox_event(tenant_id,id,event_type,payload) VALUES($1,$2,'sale.reversed',$3::jsonb)",[a.tenantId,randomUUID(),JSON.stringify({saleId})]);
 });
}
