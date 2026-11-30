'use server';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {requireOwner,OperationError} from '../lib/operations';
import {changeStaff} from '../lib/staff';
export async function changeStaffAction(_: {error:string},f:FormData){const actor=await requireOwner();try{await changeStaff(actor,f)}catch(e){return {error:e instanceof OperationError?e.message:'Não foi possível alterar as permissões.'}}revalidatePath('/equipe');redirect('/equipe?ok=1')}
