import Link from 'next/link';
import {randomUUID} from 'node:crypto';
import {requireAccess} from '../../lib/operations';
import {posData} from '../../lib/staff';
import {Pos} from '../forms';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<{ok?:string}>}){const a=await requireAccess('sell'),{items,customers,open}=await posData(a),q=await searchParams;if(!open)return <section className="panel cash-open"><h1>Caixa fechado</h1><p>{a.role==='owner'?'Abra o caixa antes de registrar vendas.':'Solicite ao proprietário a abertura do caixa.'}</p>{a.role==='owner'&&<Link className="primary" href="/caixa">Abrir caixa</Link>}</section>;return <><div className="page-heading"><span className="eyebrow">BALCÃO</span><h1>Ponto de venda</h1><p>Monte o carrinho e registre pagamentos recebidos no balcão.</p></div>{q.ok==='1'&&<p role="status" className="notice">Venda registrada. Estoque atualizado.</p>}<Pos key={randomUUID()} items={items} requestId={randomUUID()} customers={customers}/></>}
