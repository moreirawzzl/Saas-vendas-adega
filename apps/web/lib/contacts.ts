import 'server-only';
import {randomUUID} from 'node:crypto';
import {tx,field,id,audit,OperationError,type Owner} from './operations';
export type ContactKind='customer'|'supplier';
export type Contact={id:string;name:string;phone:string;email:string;note:string;active:boolean};
export async function contacts(a:Owner,kind:ContactKind,activeOnly=false){return tx(a,async c=>(await c.query('SELECT id,name,phone,email,note,active FROM app.contact WHERE tenant_id=$1 AND kind=$2 AND ($3::boolean=false OR active) ORDER BY active DESC,name,id LIMIT 500',[a.tenantId,kind,activeOnly])).rows as Contact[])}
export async function saveContact(a:Owner,f:FormData){
 const kind=field(f,'kind'),name=field(f,'name'),phone=field(f,'phone'),email=field(f,'email').toLowerCase(),note=field(f,'note'),existing=field(f,'id');
 if(!['customer','supplier'].includes(kind)||name.length<2||name.length>120||!/^[-+() 0-9]{0,20}$/.test(phone)||email.length>254||(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))||note.length>300)throw new OperationError('Confira os dados do contato.');
 return tx(a,async c=>{const key=existing?id(existing):randomUUID();if(existing){const r=await c.query('UPDATE app.contact SET name=$1,phone=$2,email=$3,note=$4 WHERE tenant_id=$5 AND id=$6 AND kind=$7',[name,phone,email,note,a.tenantId,key,kind]);if(!r.rowCount)throw new OperationError('Contato não encontrado.')}else await c.query('INSERT INTO app.contact(tenant_id,id,kind,name,phone,email,note) VALUES($1,$2,$3,$4,$5,$6,$7)',[a.tenantId,key,kind,name,phone,email,note]);await audit(c,a,'contact.save',key);return kind});
}
export async function toggleContact(a:Owner,f:FormData){const key=id(field(f,'id')),kind=field(f,'kind'),active=field(f,'active');if(!['customer','supplier'].includes(kind)||!['yes','no'].includes(active))throw new OperationError('Solicitação inválida.');return tx(a,async c=>{const r=await c.query('UPDATE app.contact SET active=$1 WHERE tenant_id=$2 AND id=$3 AND kind=$4',[active==='yes',a.tenantId,key,kind]);if(!r.rowCount)throw new OperationError('Contato não encontrado.');await audit(c,a,active==='yes'?'contact.activate':'contact.archive',key);return kind})}
