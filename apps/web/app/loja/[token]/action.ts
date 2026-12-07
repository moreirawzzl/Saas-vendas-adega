'use server';
import {readStore} from '../../../lib/store';
import {createOrder} from '../../../lib/orders';
import {OperationError} from '../../../lib/operations';
export async function submit(token:string,requestId:string,_state:string,f:FormData){
 const owner=readStore(token);
 if(!owner)return 'Link inválido ou vencido.';
 const name=String(f.get('name')??'').trim(),phone=String(f.get('phone')??'').replace(/\D/g,'');
 if(name.length<2||name.length>80||!/^\d{10,11}$/.test(phone)||f.get('adult')!=='on')return 'Confira nome, telefone com DDD e idade.';
 const data=new FormData();
 data.set('requestId',requestId);
 data.set('channel','online');
 data.set('customer','');
 data.set('note','Retirada • '+name+' • WhatsApp '+phone+' • Conferir documento na retirada');
 for(const key of ['cart','prices'])data.set(key,String(f.get(key)));
 try{await createOrder(owner,data,true);return 'ok'}
 catch(e){return e instanceof OperationError?e.message:'Não foi possível registrar. Confira com a loja antes de repetir.'}
}
