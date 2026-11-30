import 'server-only';
import {tx,field,id,audit,OperationError,type Owner} from './operations';
export type StaffMember={id:string;name:string;active:boolean;can_sell:boolean;can_view_own_sales:boolean};
export async function staffList(a:Owner){return tx(a,async c=>(await c.query("SELECT user_id AS id,display_name AS name,active,can_sell,can_view_own_sales FROM app.membership WHERE tenant_id=$1 AND role='seller' ORDER BY display_name,user_id LIMIT 500",[a.tenantId])).rows as StaffMember[])}
export async function changeStaff(a:Owner,f:FormData){
 const target=id(field(f,'id')),active=field(f,'active'),sell=field(f,'sell'),history=field(f,'history');
 if(![active,sell,history].every(v=>v==='yes'||v==='no')||target===a.id)throw new OperationError('Permissões inválidas.');
 return tx(a,async c=>{
 const result=await c.query("UPDATE app.membership SET active=$1,can_sell=$2,can_view_own_sales=$3,session_version=session_version+1 WHERE tenant_id=$4 AND user_id=$5 AND role='seller'",[active==='yes',sell==='yes',history==='yes',a.tenantId,target]);
 if(result.rowCount!==1)throw new OperationError('Funcionário não encontrado.');await audit(c,a,'staff.permissions',target);
 });
}
export async function posData(a:Owner){return tx(a,async c=>{
 const items=(await c.query('SELECT id,sku,name,price_cents,on_hand,reserved FROM app.product WHERE tenant_id=$1 ORDER BY name,id LIMIT 500',[a.tenantId])).rows as {id:string;sku:string;name:string;price_cents:string;on_hand:string;reserved:string}[];
 const customers=(await c.query("SELECT id,name FROM app.contact WHERE tenant_id=$1 AND kind='customer' AND active ORDER BY name,id LIMIT 500",[a.tenantId])).rows as {id:string;name:string}[];
 const shift=await c.query('SELECT 1 FROM app.cash_shift WHERE tenant_id=$1 AND closed_at IS NULL',[a.tenantId]);
 return {items,customers,open:!!shift.rowCount};
 },'sell')}
export async function ownSales(a:Owner){return tx(a,async c=>(await c.query('SELECT s.id,s.created_at,s.payment_method,s.total_cents,r.reason IS NOT NULL AS reversed FROM app.sale s LEFT JOIN app.sale_reversal r ON r.tenant_id=s.tenant_id AND r.sale_id=s.id WHERE s.tenant_id=$1 AND s.actor_id=$2 ORDER BY s.created_at DESC,s.id LIMIT 100',[a.tenantId,a.id])).rows as {id:string;created_at:Date;payment_method:string;total_cents:string;reversed:boolean}[],'own-sales')}
