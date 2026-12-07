import 'server-only';
import {createCipheriv,createDecipheriv,randomBytes,createHash} from 'node:crypto';
import type {Owner} from './operations';
function key(){
 const secret=process.env.AUTH_SECRET;
 if(!secret||secret.length<32)throw Error('Configure AUTH_SECRET com pelo menos 32 caracteres.');
 return createHash('sha256').update('adega-store-v1:'+secret).digest();
}
export function storeLink(a:Owner){
 const iv=randomBytes(12), cipher=createCipheriv('aes-256-gcm',key(),iv);
 const data=JSON.stringify({id:a.id,tenantId:a.tenantId,tenantName:a.tenantName,sessionVersion:a.sessionVersion,expires:Date.now()+30*86400000});
 return '/loja/'+Buffer.concat([iv,cipher.update(data),cipher.final(),cipher.getAuthTag()]).toString('base64url');
}
export function readStore(token:string):Owner|null{
 try{
 if(token.length>2048)return null;
 const raw=Buffer.from(token,'base64url'),d=createDecipheriv('aes-256-gcm',key(),raw.subarray(0,12));
 d.setAuthTag(raw.subarray(-16));
 const value=JSON.parse(Buffer.concat([d.update(raw.subarray(12,-16)),d.final()]).toString());
 return value.expires>Date.now()?{...value,role:'owner',displayName:'Vitrine',canSell:false,canViewOwnSales:false}:null;
 }catch{return null}
}
