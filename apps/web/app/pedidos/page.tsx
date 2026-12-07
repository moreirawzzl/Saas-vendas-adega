import {storeLink} from '../../lib/store';
import Link from 'next/link';
import {randomUUID} from 'node:crypto';
import {requireOwner,products} from '../../lib/operations';
import {contacts} from '../../lib/contacts';
import {listOrders,channelLabels} from '../../lib/orders';
import {money,date} from '../../lib/format';
import {OrderForm,OrderStatus} from '../order-forms';
export const dynamic='force-dynamic';
const labels:Record<string,string>={pending:'Pendente',confirmed:'Confirmado',cancelled:'Cancelado',completed:'Concluído'};
export default async function Page(){const a=await requireOwner();const [orders,items,customers]=await Promise.all([listOrders(a),products(a),contacts(a,'customer',true)]);return <><div className="page-heading"><span className="eyebrow">ATENDIMENTO</span><h1>Pedidos</h1><p>Registre solicitações, confirme e finalize pelo caixa.</p>{process.env.AUTH_SECRET&&process.env.AUTH_SECRET.length>=32&&<p><a href={storeLink(a)} target="_blank" rel="noreferrer">Abrir vitrine para compartilhar ↗</a> · Copie o endereço da vitrine. O link vale por 30 dias e mostra produtos disponíveis e preços.</p>}</div><div className="ops-columns"><section className="panel"><h2>Novo pedido</h2><OrderForm requestId={randomUUID()} items={items} customers={customers}/></section><section className="panel"><h2>Histórico de pedidos</h2>{orders.map(o=><div className="stock-alert" key={o.id} style={{display:'block'}}><strong>{o.customer_name??(o.channel==='online'?'Retirada online':'Cliente não identificado')} · #{o.id.slice(0,8)} · {labels[o.status]}</strong><p>{date(o.created_at)} · {channelLabels[o.channel]} · {money(o.total)}</p>{o.items.map(i=><p key={i.id}>{i.quantity} × {i.name}</p>)}{o.note&&<p>{o.note}</p>}{o.status==='pending'&&<OrderStatus id={o.id} status="confirmed" label="Confirmar pedido"/>}{o.status==='confirmed'&&<Link className="primary" href={'/pdv?pedido='+o.id}>Finalizar no PDV</Link>}{['pending','confirmed'].includes(o.status)&&<OrderStatus id={o.id} status="cancelled" label="Cancelar"/>}{o.sale_id&&<p>Venda: {o.sale_id.slice(0,8)}</p>}</div>)}{!orders.length&&<p className="empty">Nenhum pedido registrado.</p>}</section></div></>}
