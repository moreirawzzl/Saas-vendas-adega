'use server';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {requireOwner,requireAccess,saveProduct,adjustStock,registerSale,OperationError} from '../lib/operations';
export type ActionState={error:string};
function err(e:unknown){if(e instanceof OperationError)return e.message;if(typeof e==='object'&&e&&'code' in e&&e.code==='23505')return 'Já existe um registro com esse identificador.';return 'Não foi possível concluir. Confira os dados e tente novamente.'}
export async function productAction(_:ActionState,f:FormData):Promise<ActionState>{const a=await requireOwner();try{await saveProduct(a,f)}catch(e){return {error:err(e)}}revalidatePath('/produtos');revalidatePath('/painel');redirect('/produtos?ok=1')}
export async function stockAction(_:ActionState,f:FormData):Promise<ActionState>{const a=await requireOwner();try{await adjustStock(a,f)}catch(e){return {error:err(e)}}revalidatePath('/estoque');revalidatePath('/painel');redirect('/estoque?ok=1')}
export async function saleAction(_:ActionState,f:FormData):Promise<ActionState>{const a=await requireAccess('sell');try{await registerSale(a,f)}catch(e){return {error:err(e)}}for(const p of ['/painel','/pdv','/estoque','/produtos','/vendas','/pedidos','/notificacoes'])revalidatePath(p);redirect(a.role==='owner'?'/vendas?ok=1':'/pdv?ok=1')}
