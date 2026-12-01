import 'server-only';
import {OperationError} from './operations';
const cache=new Map<string,{until:number,value:unknown}>();
const limits=new Map<string,{count:number,until:number}>();
export function limit(key:string,max=10){const now=Date.now();for(const [k,v] of limits)if(v.until<=now)limits.delete(k);const s=limits.get(key)||{count:0,until:now+60000};if(s.count>=max)throw new OperationError('Limite temporário de consultas.');s.count++;if(limits.size>=1000&&!limits.has(key))throw new OperationError('Serviço ocupado.');limits.set(key,s)}
async function request(url:string,init:RequestInit={}):Promise<any>{
 const r=await fetch(url,{...init,headers:{Accept:'application/json','User-Agent':'AdegaSaaS/0.0.14 (https://github.com/moreirawzzl/Saas-vendas-adega)',...init.headers},signal:AbortSignal.timeout(10000),redirect:'error',cache:'no-store'});
 if(!r.ok)throw new OperationError(r.status===404?'Registro não encontrado.':'Provedor indisponível ou sem autorização (HTTP '+r.status+').');
 const reader=r.body?.getReader();if(!reader)throw new OperationError('Resposta vazia.');
 let size=0;const parts:Uint8Array[]=[];try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1_000_000)throw new OperationError('Resposta muito grande.');parts.push(value)}}finally{await reader.cancel().catch(()=>{})}
 return JSON.parse(Buffer.concat(parts).toString('utf8'));
}
const clean=(v:unknown,n=120)=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,n);
async function cached<T>(key:string,fn:()=>Promise<T>):Promise<T>{const hit=cache.get(key);if(hit&&hit.until>Date.now())return hit.value as T;const value=await fn();while(cache.size>=250){const first=cache.keys().next().value;if(first===undefined)break;cache.delete(first)}cache.set(key,{until:Date.now()+3600000,value});return value}
export async function barcode(code:string){if(!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(code))throw new OperationError('Informe um código de barras de 8, 12, 13 ou 14 dígitos.');return cached('off:'+code,async()=>{limit('off',60);const r=await request('https://world.openfoodfacts.org/api/v2/product/'+code+'.json?fields=product_name,brands,quantity');if(r.status!==1||!r.product?.product_name)throw new OperationError('Produto não encontrado. Preencha manualmente.');return {code,name:clean(r.product.product_name),brand:clean(r.product.brands),quantity:clean(r.product.quantity)}})}
export async function company(code:string){if(!/^\d{14}$/.test(code))throw new OperationError('CNPJ inválido.');return cached('cnpj:'+code,async()=>{limit('brasil',30);const d=await request('https://brasilapi.com.br/api/cnpj/v1/'+code);return {name:clean(d.razao_social),trade:clean(d.nome_fantasia),city:clean(d.municipio),state:clean(d.uf),status:clean(d.descricao_situacao_cadastral)}})}
// Single designated synthetic tenant, never usable in production. Never pass shared credentials to other shops.
export function labAllowed(tenantId:string){return process.env.NODE_ENV==='development'&&process.env.ADEGA_INTEGRATIONS_LAB==='1'&&!!process.env.ADEGA_INTEGRATIONS_TENANT&&tenantId===process.env.ADEGA_INTEGRATIONS_TENANT}
function lab(tenantId:string){if(!labAllowed(tenantId))throw new OperationError('Laboratório indisponível para esta adega.');limit('lab:'+tenantId,5)}
export async function paymentTest(tenantId:string){
 lab(tenantId);const token=process.env.ADEGA_MP_TEST_TOKEN;
 if(!token||!token.startsWith('TEST-'))throw new OperationError('Configure um token de teste TEST- do Mercado Pago. Credenciais de produção são recusadas.');
 // Read-only credential verification. No payment or checkout is created.
 const d=await request('https://api.mercadopago.com/users/me',{headers:{Authorization:'Bearer '+token}});
 if(!d.id)throw new OperationError('Conta de teste não identificada.');
 return 'Credencial de teste respondeu à API. Nenhuma cobrança criada.';
}
export type Quote={name:string;company:string;price:string;days:number|null};
export async function shippingTest(tenantId:string,data:{from:string;to:string;width:number;height:number;length:number;weight:number;value:number}):Promise<Quote[]>{
 lab(tenantId);const token=process.env.ADEGA_MELHOR_ENVIO_SANDBOX_TOKEN;
 if(!token)throw new OperationError('Configure a credencial do sandbox do Melhor Envio.');
 if(!/^\d{8}$/.test(data.from)||!/^\d{8}$/.test(data.to)||![data.width,data.height,data.length].every(x=>Number.isFinite(x)&&x>=1&&x<=100)||!Number.isFinite(data.weight)||data.weight<=0||data.weight>30||!Number.isFinite(data.value)||data.value<0||data.value>10000)throw new OperationError('Confira os CEPs, dimensões, peso e valor.');
 const result=await request('https://sandbox.melhorenvio.com.br/api/v2/me/shipment/calculate',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({from:{postal_code:data.from},to:{postal_code:data.to},package:{width:data.width,height:data.height,length:data.length,weight:data.weight},options:{insurance_value:data.value,receipt:false,own_hand:false}})});
 if(!Array.isArray(result))throw new OperationError('Cotação indisponível.');
 return result.filter((x:any)=>!x.error&&Number.isFinite(Number(x.price))).slice(0,15).map((x:any)=>({name:clean(x.name),company:clean(x.company?.name),price:clean(x.price,30),days:Number.isFinite(x.delivery_time)?x.delivery_time:null}));
}
