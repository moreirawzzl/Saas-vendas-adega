import {auth} from '../../../../auth';
import {authEnabled} from '../../../../lib/db';
import {readReceipt} from '../../../../lib/receipts';
export const dynamic='force-dynamic';
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){
 const s=authEnabled()?await auth():null;if(!s?.user?.id)return new Response('Acesso negado',{status:401});
 if(s.user.role!=='owner'&&!s.user.canViewOwnSales)return new Response('Acesso negado',{status:403});
 try{const {id}=await params;const jpeg=await readReceipt(s.user,id);if(!jpeg)return new Response('Comprovante não encontrado',{status:404});return new Response(new Uint8Array(jpeg),{headers:{'Content-Type':'image/jpeg','Content-Disposition':'inline; filename="comprovante.jpg"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});}catch{return new Response('Comprovante não encontrado',{status:404})}
}
