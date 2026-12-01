import Link from 'next/link';
import {auth} from '../../../auth';
import {authEnabled} from '../../../lib/db';
import {receiptDigest} from '../../../lib/receipt-ticket';
import {lookupTicket} from '../../../lib/receipts';
import {ReceiptForm} from './receipt-form';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<{ticket?:string}>}){
 const {ticket}=await searchParams;
 if(!ticket||!receiptDigest(ticket))return <section className="panel"><h1>QR inválido</h1><p>Gere outro link no PDV.</p></section>;
 const s=authEnabled()?await auth():null;if(!s?.user?.id)return <section className="panel"><h1>Entre na sua conta</h1><p>Entre na mesma conta usada no caixa e escaneie novamente.</p><Link className="primary" href="/login">Entrar</Link></section>;
 if(!(s.user.role==='owner'||s.user.canSell))return <section className="panel"><h1>Acesso negado</h1></section>;
 let request:string|undefined|null;try{request=await lookupTicket(s.user,ticket)}catch{}
 if(!request)return <section className="panel"><h1>QR indisponível</h1><p>Expirado, utilizado ou vinculado a outra conta.</p></section>;
 return <section className="panel"><h1>Fotografar comprovante</h1><p>Carrinho {request.slice(0,8)} · fotografe somente o recibo necessário à venda.</p><ReceiptForm ticket={ticket}/></section>;
}
