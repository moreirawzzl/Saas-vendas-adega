'use server';
import {requireAccess,OperationError} from '../../../lib/operations';
import {attachReceipt} from '../../../lib/receipts';
export async function uploadReceipt(_: {error:string;ok:boolean},f:FormData){const a=await requireAccess('sell');const ticket=f.get('ticket');if(typeof ticket!=='string')return {error:'Link inválido.',ok:false};try{await attachReceipt(a,ticket,f.get('photo'));return {error:'',ok:true}}catch(e){return {error:e instanceof OperationError?e.message:'Não foi possível anexar a foto.',ok:false}}}
