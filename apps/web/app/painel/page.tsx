import {redirect} from 'next/navigation';
import Link from 'next/link';
import {auth,signOut} from '../../auth';
import {authEnabled} from '../../lib/db';
export const dynamic='force-dynamic';
export default async function Panel(){
 if(!authEnabled())redirect('/login');
 const session=await auth();if(!session?.user?.id)redirect('/login');
 const u=session.user;
 return <><div className="page-heading"><span className="eyebrow">ESTABELECIMENTO VERIFICADO</span><h1>{u.tenantName}</h1><p>Acesso autenticado com senha e segundo fator.</p></div><section className="panel"><div className="panel-head"><div><span className="eyebrow">CONTA ATIVA</span><h2>{u.role==='owner'?'Proprietário':u.role}</h2></div><form action={async()=>{'use server';await signOut({redirectTo:'/login'})}}><button className="secondary" type="submit">Sair</button></form></div><p>Esta sessão é verificada no banco. Acesso a dados comerciais ainda não liberado nesta fase.</p><Link className="primary" href="/financeiro/calculadora">Calculadora financeira</Link></section></>
}
