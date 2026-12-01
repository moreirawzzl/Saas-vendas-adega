'use client';
import {useActionState} from 'react';
import {updateStore} from './actions';
export function StoreSettings({enabled}:{enabled:boolean}){const [s,action,pending]=useActionState(updateStore,{error:'',ok:''});return <form action={action} className="ops-form"><label>Disponibilidade<select name="enabled" defaultValue={enabled?'yes':'no'}><option value="no">Loja fechada</option><option value="yes">Loja aberta ao público</option></select></label><p>Ao abrir, produtos disponíveis e preços de venda tornam-se públicos. Verifique o catálogo e as regras de venda de bebidas alcoólicas.</p><button className="primary" disabled={pending}>Salvar loja</button>{s.error&&<p role="alert" className="error">{s.error}</p>}{s.ok&&<p role="status" className="notice">{s.ok}</p>}</form>}
