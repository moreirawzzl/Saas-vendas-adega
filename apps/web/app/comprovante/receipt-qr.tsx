import QRCode from 'qrcode';
import {issueReceiptTicket} from '../../../packages/core/src/receipt-ticket';
import type {Owner} from '../../lib/operations';
export async function ReceiptQR({actor,requestId}:{actor:Owner;requestId:string}){
 const token=issueReceiptTicket(actor.tenantId,actor.id,requestId,process.env.AUTH_SECRET??'');
 const relative='/comprovante/capturar?ticket='+encodeURIComponent(token);
 let absolute:string|undefined,qr:string|undefined;
 try{const origin=new URL(process.env.ADEGA_RECEIPT_ORIGIN??process.env.AUTH_URL??'');if(origin.protocol==='https:'&&!origin.username&&!origin.password&&!origin.search&&!origin.hash&&origin.pathname==='/'){absolute=new URL(relative,origin).href;qr=await QRCode.toDataURL(absolute,{width:224,margin:2,errorCorrectionLevel:'M'});}}catch{}
 return <details className="panel" style={{marginTop:16}}><summary>Comprovante opcional — foto ou QR Code</summary><p>O comprovante fica vinculado a este carrinho. O link expira em 15 minutos e exige login na mesma conta. Não substitui uma nota fiscal.</p>{qr&&absolute?<><img width={224} height={224} src={qr} alt="QR Code para fotografar o comprovante na mesma conta"/><p>Escaneie pelo celular e confirme o envio.</p></>:<p className="muted">O QR para outro dispositivo exige um endereço HTTPS acessível (ADEGA_RECEIPT_ORIGIN). Neste ambiente local, use o botão no computador.</p>}<a className="secondary" href={relative} target="_blank" rel="noopener noreferrer">Abrir câmera / anexar foto</a></details>;
}
