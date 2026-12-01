'use server';
import QRCode from 'qrcode';
import {requireAccess,OperationError} from '../../lib/operations';
import {issueTicket,revokeTicket} from '../../lib/receipts';
type State={error:string;link:string;qr:string;message:string};
export async function generateQR(requestId:string,_:State,f:FormData):Promise<State>{const a=await requireAccess('sell');try{
 if(f.get('op')==='revoke'){await revokeTicket(a,requestId);return {error:'',link:'',qr:'',message:'QR cancelado.'}}
 const ticket=await issueTicket(a,requestId),link='/comprovante/capturar?ticket='+encodeURIComponent(ticket);let qr='';
 try{const origin=new URL(process.env.ADEGA_RECEIPT_ORIGIN??process.env.AUTH_URL??'');if(origin.protocol==='https:'&&!origin.username&&!origin.password&&!origin.search&&!origin.hash&&origin.pathname==='/')qr=await QRCode.toDataURL(new URL(link,origin).href,{width:224,margin:2,errorCorrectionLevel:'M'});}catch{}
 return {error:'',link,qr,message:'Link válido por cinco minutos e para um único envio.'};
 }catch(e){return {error:e instanceof OperationError?e.message:'Não foi possível gerar o comprovante.',link:'',qr:'',message:''}}}
