'use server';
import {requireOwner,OperationError} from '../lib/operations';
import {createOrder,changeOrder} from '../lib/orders';
import {saveFollowup,resolveFollowup} from '../lib/followups';
import {revalidatePath} from 'next/cache';
type State={error:string;ok:string};
async function run(f:FormData,fn:typeof createOrder,path:string):Promise<State>{const a=await requireOwner();try{await fn(a,f)}catch(e){return {error:e instanceof OperationError?e.message:'Não foi possível salvar. Confira os dados.',ok:''}}revalidatePath(path);return {error:'',ok:'Salvo com sucesso.'}}
export async function orderAction(_:State,f:FormData){return run(f,createOrder,'/pedidos')}
export async function orderStatusAction(_:State,f:FormData){return run(f,changeOrder,'/pedidos')}
export async function followupAction(_:State,f:FormData){return run(f,saveFollowup,'/notificacoes')}
export async function resolveAction(_:State,f:FormData){return run(f,resolveFollowup,'/notificacoes')}
