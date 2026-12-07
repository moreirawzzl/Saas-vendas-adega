import {notFound} from 'next/navigation';
import {randomUUID} from 'node:crypto';
import {readStore} from '../../../lib/store';
import {products} from '../../../lib/operations';
import Cart from './cart';
export const dynamic='force-dynamic';
export default async function Store({params}:{params:Promise<{token:string}>}){
 const {token}=await params;
 const owner=readStore(token);
 if(!owner)notFound();
 const rows=await products(owner).catch(()=>null);
 if(!rows) return <p>Vitrine indisponível. Peça um novo link à adega.</p>;
 const items=rows.filter(p=>Number(p.on_hand)>Number(p.reserved)).map(p=>({id:p.id,name:p.name,price:String(p.price_cents)}));
 return <><div className="page-heading"><span className="eyebrow">PEDIDO PARA RETIRADA</span><h1>{owner.tenantName}</h1><p>Aguarde a confirmação da loja antes de sair. Pagamento na retirada.</p></div>
 {items.length?<Cart token={token} items={items} requestId={randomUUID()}/>:<p>Sem produtos disponíveis no momento.</p>}</>;
}
