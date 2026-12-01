import {requireOwner,tx} from '../../lib/operations';
import {date} from '../../lib/format';
export const dynamic='force-dynamic';
const labels:Record<string,string>={trial:'Avaliação',standard:'Essencial',professional:'Profissional'};
export default async function Page(){const a=await requireOwner(),p=await tx(a,async c=>(await c.query('SELECT plan,status,valid_until,updated_at FROM app.subscription WHERE tenant_id=$1',[a.tenantId])).rows[0]);return <><div className="page-heading"><span className="eyebrow">CONTA / CONTRATAÇÃO</span><h1>Meu plano</h1><p>{a.tenantName}</p></div><section className="panel"><h2>{p?labels[p.plan]:'Ambiente de desenvolvimento'}</h2>{p?<><p>Situação: {p.status==='active'?'Ativo':p.status}</p><p>Validade: {date(p.valid_until)}</p><p className="muted">Renovação e contratação são confirmadas pelo responsável da plataforma. Não há cobrança automática.</p></>:<p>Sem assinatura comercial cadastrada. Os dados locais permanecem preservados.</p>}</section></>}
