import Link from 'next/link';
import {randomUUID} from 'node:crypto';
import {requireAccess,OperationError} from '../../lib/operations';
import {posData} from '../../lib/staff';
import {orderForPos} from '../../lib/orders';
import {Pos} from '../forms';
import {ReceiptQR} from '../comprovante/receipt-qr';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<{ok?:string;pedido?:string}>}){const a=await requireAccess('sell'),{items,customers,open}=await posData(a),q=await searchParams;if(!open)return <section className="panel cash-open"><h1>Caixa fechado</h1><p>{a.role==='owner'?'Abra o caixa antes de registrar vendas.':'Solicite ao proprietário a abertura do caixa.'}</p>{a.role==='owner'&&<Link className="primary" href="/caixa">Abrir caixa</Link>}</section>;
 let order:Awaited<ReturnType<typeof orderForPos>>|undefined;
 if(q.pedido){if(a.role!=='owner')return <p className="error">Somente o proprietário finaliza pedidos.</p>;try{order=await orderForPos(a,q.pedido);if(Object.keys(order.cart).some(k=>!items.some(p=>p.id===k))||(order.customer&&!customers.some(c=>c.id===order!.customer)))throw new OperationError('Produto ou cliente indisponível. Revise o pedido.');}catch(e){return <section className="panel"><p className="error">{e instanceof OperationError?e.message:'Não foi possível carregar o pedido.'}</p><Link href="/pedidos">Voltar aos pedidos</Link></section>}}
 const requestId=randomUUID();
 return <><div className="page-heading"><span className="eyebrow">BALCÃO</span><h1>Ponto de venda</h1><p>Monte o carrinho e registre pagamentos recebidos no balcão.</p></div>{order&&<p className="notice">Finalizando pedido {order.id.slice(0,8)}. Confira preços e disponibilidade atuais antes de confirmar o pagamento.</p>}{q.ok==='1'&&<p role="status" className="notice">Venda registrada. Estoque atualizado.</p>}<Pos key={randomUUID()} items={items} requestId={requestId} customers={customers} order={order}/><ReceiptQR actor={a} requestId={requestId}/></>}
