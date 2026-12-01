import {createHmac,timingSafeEqual} from 'node:crypto';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const sign=(body:string,secret:string)=>createHmac('sha256',secret).update('adega-receipt-v1:'+body).digest('base64url');
type Ticket={tenant:string;actor:string;request:string;exp:number};
export function issueReceiptTicket(tenant:string,actor:string,request:string,secret:string,now=Date.now()){
 if(![tenant,actor,request].every(x=>uuid.test(x))||secret.length<32)throw Error('Configuração de comprovante inválida.');
 const body=Buffer.from(JSON.stringify({tenant,actor,request,exp:now+15*60*1000})).toString('base64url');return body+'.'+sign(body,secret);
}
export function verifyReceiptTicket(ticket:string,secret:string,now=Date.now()):Ticket|null{
 if(secret.length<32||ticket.length>1000||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(ticket))return null;
 const [body,signature]=ticket.split('.');if(!timingSafeEqual(Buffer.from(signature),Buffer.from(sign(body,secret))))return null;
 try{const x=JSON.parse(Buffer.from(body,'base64url').toString('utf8'));if(![x.tenant,x.actor,x.request].every(v=>typeof v==='string'&&uuid.test(v))||!Number.isSafeInteger(x.exp)||x.exp<=now||x.exp>now+15*60*1000)return null;return x;}catch{return null}
}
