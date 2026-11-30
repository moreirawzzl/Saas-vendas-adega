import {randomUUID} from 'node:crypto';
import {requireOwner,products} from '../../lib/operations';
import {Pos} from '../forms';
export const dynamic='force-dynamic';
export default async function Page(){const a=await requireOwner();const items=await products(a);return <><div className="page-heading"><span className="eyebrow">BALCÃO</span><h1>Ponto de venda</h1><p>Monte o carrinho e registre pagamentos recebidos no balcão.</p></div><Pos items={items} requestId={randomUUID()}/></>}
