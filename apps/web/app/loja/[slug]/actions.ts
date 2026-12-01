'use server';
import {revalidatePath} from 'next/cache';
import {publicOrder} from '../../../lib/storefront';
import {OperationError} from '../../../lib/operations';
export type CheckoutState={error:string;orderId:string};
export async function checkout(slug:string,_:CheckoutState,f:FormData):Promise<CheckoutState>{
 try{const key=await publicOrder(slug,f);if(!key)return {error:'Loja indisponível.',orderId:''};revalidatePath('/pedidos');return {error:'',orderId:key}}
 catch(e){return {error:e instanceof OperationError?e.message:'Não foi possível enviar. Tente novamente.',orderId:''}}
}
