import Link from 'next/link';
import {auth} from '../../../auth';
import {authEnabled} from '../../../lib/db';
import {verifyReceiptTicket} from '../../../../../../packages/core/src/receipt-ticket';
import {ReceiptForm} from './receipt-form';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<{ticket?:string}>}){
 const {ticket}=await searchParams;const t=verifyReceiptTicket(ticket??'',process.env.AUTH_SECRET??'');
 if(!t)return <section className="panel"><h1>QR expirado</h1><p>Abra um novo carrinho para gerar outro link.</p></section>;
 const s=authEnabled()?await auth():null;
 if(!s?.user?.id)return <section className="panel"><h1>Entre na sua conta</h1><p>Entre na mesma conta usada no caixa e depois abra novamente o link ou escaneie o QR.</p><Link className="primary" href="/login">Entrar</Link></section>;
 if(t.tenant!==s.user.tenantId||t.actor!==s.user.id||!(s.user.role==='owner'||s.user.canSell))return <section className="panel"><h1>Acesso negado</h1><p>Este comprovante pertence a outro operador.</p></section>;
 return <section className="panel"><h1>Fotografar comprovante</h1><p>Carrinho {t.request.slice(0,8)} · fotografe somente o recibo necessário à venda.</p><ReceiptForm ticket={ticket!}/></section>;
}
