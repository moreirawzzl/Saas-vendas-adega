'use server';
import {requireOwner,OperationError} from '../../lib/operations';
import {setStorefront} from '../../lib/storefront';
import {revalidatePath} from 'next/cache';
export async function updateStore(_: {error:string;ok:string},f:FormData){const a=await requireOwner();try{const value=f.get('enabled');if(value!=='yes'&&value!=='no')throw new OperationError('Escolha uma opção.');await setStorefront(a,value==='yes');revalidatePath('/minha-loja');return {error:'',ok:'Configuração salva.'}}catch(e){return {error:e instanceof OperationError?e.message:'Não foi possível salvar.',ok:''}}}
