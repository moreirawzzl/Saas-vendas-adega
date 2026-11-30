import Link from 'next/link';
import {requireAccess} from '../../lib/operations';
import {ownSales} from '../../lib/staff';
import {money,date,paymentLabels} from '../../lib/format';
export const dynamic='force-dynamic';
export default async function Page(){const a=await requireAccess('own-sales'),sales=await ownSales(a);return <><div className="page-heading"><span className="eyebrow">OPERAÇÃO / MINHAS VENDAS</span><h1>Minhas vendas</h1><p>Histórico dos registros realizados pela sua conta.</p></div><section className="panel"><div className="table-scroll"><table><thead><tr><th>Data</th><th>Venda</th><th>Pagamento</th><th>Valor</th><th>Situação</th></tr></thead><tbody>{sales.map(s=><tr key={s.id}><td>{date(s.created_at)}</td><td>{s.id.slice(0,8)}</td><td>{paymentLabels[s.payment_method]}</td><td>{money(s.total_cents)}</td><td>{s.reversed?'Estornada':'Concluída'}</td></tr>)}</tbody></table></div>{!sales.length&&<p className="empty">Nenhuma venda registrada pela sua conta.</p>}<p className="muted">Últimos 100 registros.</p>{(a.role==='owner'||a.canSell)&&<Link className="primary" href="/pdv">Nova venda</Link>}</section></>}
