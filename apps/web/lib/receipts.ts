import 'server-only';
import sharp from 'sharp';
import {tx,audit,id,OperationError,type Owner} from './operations';
import {newReceiptTicket,receiptDigest} from './receipt-ticket';
export async function issueTicket(a:Owner,requestId:string){
 const request=id(requestId),ticket=newReceiptTicket(),hash=receiptDigest(ticket)!;
 await tx(a,async c=>{
 await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[a.tenantId+':'+request]);
 await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[a.tenantId+':receipt-quota']);
 if((await c.query('SELECT 1 FROM app.sale WHERE tenant_id=$1 AND id=$2',[a.tenantId,request])).rowCount)throw new OperationError('Venda já finalizada.');
 if((await c.query('SELECT 1 FROM app.receipt_photo WHERE tenant_id=$1 AND request_id=$2',[a.tenantId,request])).rowCount)throw new OperationError('Este carrinho já possui comprovante.');
 await c.query('DELETE FROM app.receipt_ticket WHERE tenant_id=$1 AND expires_at<=now()',[a.tenantId]);
 const existing=(await c.query('SELECT actor_id FROM app.receipt_ticket WHERE tenant_id=$1 AND request_id=$2',[a.tenantId,request])).rows[0];if(existing&&existing.actor_id!==a.id)throw new OperationError('Carrinho pertence a outro operador.');
 const n=(await c.query('SELECT count(*)::int AS n FROM app.receipt_ticket WHERE tenant_id=$1',[a.tenantId])).rows[0].n;if(!existing&&n>=50)throw new OperationError('Limite de QR ativos atingido.');
 await c.query('DELETE FROM app.receipt_ticket WHERE tenant_id=$1 AND request_id=$2 AND actor_id=$3',[a.tenantId,request,a.id]);
 await c.query("INSERT INTO app.receipt_ticket(tenant_id,request_id,actor_id,token_hash,expires_at) VALUES($1,$2,$3,$4,now()+interval '5 minutes')",[a.tenantId,request,a.id,hash]);
 },'sell');return ticket;
}
export async function revokeTicket(a:Owner,requestId:string){return tx(a,async c=>{const request=id(requestId);await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[a.tenantId+':'+request]);await c.query('DELETE FROM app.receipt_ticket WHERE tenant_id=$1 AND request_id=$2 AND actor_id=$3',[a.tenantId,request,a.id]);},'sell')}
export async function lookupTicket(a:Owner,ticket:string){const hash=receiptDigest(ticket);if(!hash)return null;return tx(a,async c=>(await c.query('SELECT request_id FROM app.receipt_ticket WHERE tenant_id=$1 AND actor_id=$2 AND token_hash=$3 AND expires_at>now()',[a.tenantId,a.id,hash])).rows[0]?.request_id as string|undefined,'sell')}
export async function attachReceipt(a:Owner,ticket:string,file:unknown){
 const request=await lookupTicket(a,ticket),hash=receiptDigest(ticket);if(!request||!hash)throw new OperationError('QR expirado, utilizado ou conta incorreta.');
 if(!(file instanceof File)||file.size<4||file.size>750000||file.type!=='image/jpeg')throw new OperationError('Envie uma foto JPEG de até 750 KB.');
 let jpeg:Buffer;try{const original=Buffer.from(await file.arrayBuffer());const meta=await sharp(original,{limitInputPixels:12000000,failOn:'error'}).metadata();if(meta.format!=='jpeg'||(meta.pages??1)!==1)throw Error();jpeg=await sharp(original,{limitInputPixels:12000000,failOn:'error'}).rotate().resize({width:1400,height:1400,fit:'inside',withoutEnlargement:true}).jpeg({quality:72}).toBuffer();}catch{throw new OperationError('Imagem inválida. Tire outra foto.')}
 if(jpeg.length>750000)throw new OperationError('Imagem muito grande.');
 return tx(a,async c=>{
 await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[a.tenantId+':'+request]);
 await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[a.tenantId+':receipt-quota']);
 const sale=(await c.query('SELECT actor_id FROM app.sale WHERE tenant_id=$1 AND id=$2',[a.tenantId,request])).rows[0];if(sale)throw new OperationError('Venda já finalizada.');
 const consumed=await c.query('DELETE FROM app.receipt_ticket WHERE tenant_id=$1 AND request_id=$2 AND actor_id=$3 AND token_hash=$4 AND expires_at>now() RETURNING request_id',[a.tenantId,request,a.id,hash]);if(!consumed.rowCount)throw new OperationError('QR expirado ou já utilizado.');
 await c.query("DELETE FROM app.receipt_photo WHERE tenant_id=$1 AND sale_id IS NULL AND created_at<now()-interval '1 day'",[a.tenantId]);
 const existing=(await c.query('SELECT actor_id FROM app.receipt_photo WHERE tenant_id=$1 AND request_id=$2',[a.tenantId,request])).rows[0];if(existing)throw new OperationError('Carrinho já possui comprovante.');
 const count=(await c.query("SELECT count(*)::int AS n FROM app.receipt_photo WHERE tenant_id=$1 AND (sale_id IS NULL OR created_at>now()-interval '1 day')",[a.tenantId])).rows[0].n;if(!existing&&count>=100)throw new OperationError('Limite diário de anexos atingido.');
 await c.query('INSERT INTO app.receipt_photo(tenant_id,request_id,actor_id,sale_id,jpeg) VALUES($1,$2,$3,$4,$5)',[a.tenantId,request,a.id,null,jpeg]);
 await audit(c,a,'receipt.attach',request);
 },'sell');
}
export async function readReceipt(a:Owner,saleId:string){
 return tx(a,async c=>{const r=await c.query('SELECT p.jpeg FROM app.receipt_photo p JOIN app.sale s ON s.tenant_id=p.tenant_id AND s.id=p.sale_id WHERE p.tenant_id=$1 AND p.sale_id=$2 AND ($3::boolean OR s.actor_id=$4)',[a.tenantId,id(saleId),a.role==='owner',a.id]);return r.rows[0]?.jpeg as Buffer|undefined},'own-sales');
}
