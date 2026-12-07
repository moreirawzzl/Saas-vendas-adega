'use client';
import {useActionState,useState} from 'react';
import {money} from '../../../lib/format';
import {submit} from './action';
type Item={id:string;name:string;price:string};
export default function Cart({items,token,requestId}:{items:Item[];token:string;requestId:string}){
 const [q,search]=useState(''),[counts,set]=useState<Record<string,number>>({});
 const [result,action,busy]=useActionState(submit.bind(null,token,requestId),'');
 const selected=items.filter(p=>counts[p.id]>0);
 const total=selected.reduce((n,p)=>n+BigInt(p.price)*BigInt(counts[p.id]),0n);
 if(result==='ok')return <section className="panel" role="status"><h2>Pedido recebido</h2><p>Referência {requestId.slice(0,8)} · Aguarde a confirmação da adega pelo WhatsApp. Leve documento com foto.</p></section>;
 return <div className="ops-columns"><section className="panel ops-form"><h2>Produtos</h2>
 <input aria-label="Buscar produto" placeholder="Buscar produto" value={q} onChange={e=>search(e.target.value)}/>
 {items.filter(p=>p.name.toLowerCase().includes(q.trim().toLowerCase())).map(p=><div className="stock-alert" key={p.id}><span>{p.name} · {money(p.price)}</span>
 <button type="button" className="primary" disabled={busy||counts[p.id]>=99} onClick={()=>set({...counts,[p.id]:(counts[p.id]||0)+1})}>Adicionar</button></div>)}</section>
 <form action={action} className="panel ops-form"><h2>Seu pedido</h2>
 {!selected.length&&<p>Escolha os produtos para começar.</p>}
 {selected.map(p=><div className="stock-alert" key={p.id}><span>{counts[p.id]} × {p.name} · {money(BigInt(p.price)*BigInt(counts[p.id]))}</span><button type="button" disabled={busy} onClick={()=>set({...counts,[p.id]:counts[p.id]-1})}>Retirar 1</button></div>)}
 <strong>Total {money(total)}</strong>
 <input type="hidden" name="cart" value={JSON.stringify(selected.map(({id})=>({id,quantity:counts[id]})))}/>
 <input type="hidden" name="prices" value={JSON.stringify(Object.fromEntries(selected.map(p=>[p.id,p.price])))}/>
 <label>Nome<input name="name" required maxLength={80} minLength={2}/></label>
 <label>WhatsApp com DDD<input type="tel" name="phone" required maxLength={16}/></label>
 <label><input type="checkbox" name="adult" required/> Tenho 18 anos ou mais.</label>
 {result&&<p role="alert">{result}</p>}
 <button className="primary" disabled={!selected.length||busy}>{busy?'Enviando…':'Enviar pedido'}</button></form></div>
}
