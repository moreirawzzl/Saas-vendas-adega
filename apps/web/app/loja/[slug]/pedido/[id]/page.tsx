import Link from 'next/link';
import {notFound} from 'next/navigation';
import {publicOrderStatus} from '../../../../../lib/storefront';
export const dynamic='force-dynamic';
export const metadata={title:'Acompanhar pedido',robots:{index:false,follow:false},referrer:'no-referrer' as const};
const labels:Record<string,string>={pending:'Aguardando confirmação',confirmed:'Confirmado pela adega',cancelled:'Cancelado',completed:'Concluído'};
export default async function Page({params}:{params:Promise<{slug:string;id:string}>}){const {slug,id}=await params;const order=await publicOrderStatus(slug,id);if(!order)notFound();return <section className="public-confirm panel"><span className="eyebrow">{order.name}</span><h1>{labels[order.status]??'Pedido recebido'}</h1><p>Guarde este link privado para acompanhar seu pedido. Atualize a página para consultar o status.</p><Link className="primary" href={'/loja/'+slug}>Voltar à loja</Link></section>}
