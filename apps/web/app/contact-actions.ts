'use server';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {requireOwner,OperationError} from '../lib/operations';
import {saveContact,toggleContact} from '../lib/contacts';
import {reverseSale} from '../lib/reversals';
type State={error:string};
const message=(e:unknown)=>e instanceof OperationError?e.message:'Não foi possível concluir. Confira os dados.';
async function contact(f:FormData,fn:typeof saveContact):Promise<State>{const a=await requireOwner();let kind:string;try{kind=await fn(a,f)}catch(e){return {error:message(e)}}for(const p of ['/clientes','/fornecedores','/produtos','/pdv'])revalidatePath(p);redirect(kind==='customer'?'/clientes':'/fornecedores')}
export async function saveContactAction(_:State,f:FormData){return contact(f,saveContact)}
export async function toggleContactAction(_:State,f:FormData){return contact(f,toggleContact)}
export async function reverseSaleAction(_:State,f:FormData):Promise<State>{const a=await requireOwner();try{await reverseSale(a,f)}catch(e){return {error:message(e)}}for(const p of ['/vendas','/painel','/estoque','/produtos','/caixa','/financeiro','/pdv'])revalidatePath(p);redirect('/vendas?estorno=1')}
