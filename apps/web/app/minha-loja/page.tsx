import Link from 'next/link';
import {requireOwner} from '../../lib/operations';
import {storefrontSettings} from '../../lib/storefront';
import {StoreSettings} from './form';
export const dynamic='force-dynamic';
export default async function Page(){const a=await requireOwner(),s=await storefrontSettings(a);return <><div className="page-heading"><span className="eyebrow">VENDAS DIGITAIS</span><h1>Minha loja virtual</h1><p>Ative o catálogo público exclusivo da sua adega.</p></div><section className="panel"><h2>{s.name}</h2><p>Endereço: /loja/{s.slug}</p>{s.enabled&&<Link className="primary" href={'/loja/'+s.slug} target="_blank" rel="noopener noreferrer">Abrir minha loja</Link>}<StoreSettings key={String(s.enabled)} enabled={s.enabled}/><p>Pedidos entram no menu Pedidos para confirmação e finalização no PDV.</p><Link href="/pedidos">Ver pedidos</Link></section></>}
