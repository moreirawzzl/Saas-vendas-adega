import Link from 'next/link';
import {contacts} from '../../lib/contacts';
import {cashView} from '../../lib/finance';
import {randomUUID} from 'node:crypto';
import {requireOwner,products} from '../../lib/operations';
import {Pos} from '../forms';
export const dynamic='force-dynamic';
export default async function Page(){const a=await requireOwner();const [items,shift,customers]=await Promise.all([products(a),cashView(a),contacts(a,'customer',true)]);if(!shift.current)return <section className="panel cash-open"><h1>Caixa fechado</h1><p>Abra o caixa antes de registrar vendas.</p><Link className="primary" href="/caixa">Abrir caixa</Link></section>;return <><div className="page-heading"><span className="eyebrow">BALCÃO</span><h1>Ponto de venda</h1><p>Monte o carrinho e registre pagamentos recebidos no balcão.</p></div><Pos items={items} requestId={randomUUID()} customers={customers.map(({id,name})=>({id,name}))}/></>}
