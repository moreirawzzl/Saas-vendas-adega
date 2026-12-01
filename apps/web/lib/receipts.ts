import 'server-only';
import sharp from 'sharp';
import {tx,audit,id,OperationError,type Owner} from './operations';
import {verifyReceiptTicket} from '../../../packages/core/src/receipt-ticket';
export async function attachReceipt(a:Owner,ticket:string,file:unknown){
 const t=verifyReceiptTicket(ticket,process.env.AUTH_SECRET??'');if(!t||t.tenant!==a.tenantId||t.actor!==a.id)throw new OperationError('QR expirado ou conta incorreta. Gere um novo comprovante no PDV.');
 if(!(file instanceof File)||file.size<4||file.size>750000||file.type!=='image/jpeg')throw new OperationError('Envie uma foto JPEG de até 750 KB.');
 let jpeg:Buffer;try{const original=Buffer.from(await file.arrayBuffer());const meta=await sharp(original,{limitInputPixels:12000000,failOn:'error'}).metadata();if(meta.format!=='jpeg'||(meta.pages??1)!==1)throw Error();jpeg=await sharp(original,{limitInputPixels:12000000,failOn:'error'}).rotate().resize({width:1400,height:1400,fit:'inside',withoutEnlargement:true}).jpeg({quality:72}).toBuffer();}catch{throw new OperationError('Imagem inválida. Tire outra foto.')}
 if(jpeg.length>750000)throw new OperationError('Imagem muito grande.');
 return tx(a,async c=>{
 await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[a.tenantId+':'+t.request]);
 await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[a.tenantId+':receipt-quota']);
 const sale=(await c.query('SELECT actor_id FROM app.sale WHERE tenant_id=$1 AND id=$2',[a.tenantId,t.request])).rows[0];if(sale&&sale.actor_id!==a.id)throw new OperationError('Venda pertence a outro operador.');
 await c.query("DELETE FROM app.receipt_photo WHERE tenant_id=$1 AND sale_id IS NULL AND created_at<now()-interval '1 day'",[a.tenantId]);
 const existing=(await c.query('SELECT actor_id FROM app.receipt_photo WHERE tenant_id=$1 AND request_id=$2',[a.tenantId,t.request])).rows[0];if(existing&&existing.actor_id!==a.id)throw new OperationError('Comprovante pertence a outro operador.');
 const count=(await c.query("SELECT count(*)::int AS n FROM app.receipt_photo WHERE tenant_id=$1 AND (sale_id IS NULL OR created_at>now()-interval '1 day')",[a.tenantId])).rows[0].n;if(!existing&&count>=100)throw new OperationError('Limite diário de anexos atingido.');
 await c.query('INSERT INTO app.receipt_photo(tenant_id,request_id,actor_id,sale_id,jpeg) VALUES($1,$2,$3,$4,$5) ON CONFLICT(tenant_id,request_id) DO UPDATE SET jpeg=excluded.jpeg,created_at=now(),sale_id=excluded.sale_id',[a.tenantId,t.request,a.id,sale?t.request:null,jpeg]);
 await audit(c,a,'receipt.attach',t.request);
 },'sell');
}
export async function readReceipt(a:Owner,saleId:string){
 return tx(a,async c=>{const r=await c.query('SELECT p.jpeg FROM app.receipt_photo p JOIN app.sale s ON s.tenant_id=p.tenant_id AND s.id=p.sale_id WHERE p.tenant_id=$1 AND p.sale_id=$2 AND ($3::boolean OR s.actor_id=$4)',[a.tenantId,id(saleId),a.role==='owner',a.id]);return r.rows[0]?.jpeg as Buffer|undefined},'own-sales');
}
