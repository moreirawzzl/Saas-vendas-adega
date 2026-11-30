'use server';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {requireOwner,OperationError} from '../lib/operations';
import {openCash,closeCash,recordExpense,reverseExpense} from '../lib/finance';
type State={error:string};
async function run(f:FormData,op:typeof openCash,destination:string):Promise<State>{const a=await requireOwner();try{await op(a,f)}catch(e){return {error:e instanceof OperationError?e.message:'Não foi possível concluir. Verifique os dados e tente novamente.'}}for(const p of ['/caixa','/financeiro','/painel','/pdv'])revalidatePath(p);redirect(destination)}
export async function openAction(_:State,f:FormData){return run(f,openCash,'/caixa')}
export async function closeAction(_:State,f:FormData){return run(f,closeCash,'/caixa')}
export async function expenseAction(_:State,f:FormData){return run(f,recordExpense,'/financeiro')}
export async function reverseAction(_:State,f:FormData){return run(f,reverseExpense,'/financeiro')}
