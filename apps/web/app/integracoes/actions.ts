'use server';
import {requireOwner,OperationError} from '../../lib/operations';
import {barcode,company,paymentTest,shippingTest,limit,type Quote} from '../../lib/external-apis';
const error=(e:unknown)=>e instanceof OperationError?e.message:'Consulta indisponível. Tente novamente.';
export async function lookupBarcode(code:string){const a=await requireOwner();try{limit('barcode:'+a.tenantId);return {error:'',product:await barcode(String(code).replace(/\D/g,''))}}catch(e){return {error:error(e),product:null}}}
export async function lookupCompany(_: {error:string;result:string},f:FormData){const a=await requireOwner();try{limit('cnpj:'+a.tenantId);const d=await company(String(f.get('cnpj')??'').replace(/\D/g,''));return {error:'',result:[d.name,d.trade,d.city+' / '+d.state,d.status].filter(Boolean).join(' · ')}}catch(e){return {error:error(e),result:''}}}
export async function checkPayment(_: {error:string;result:string},_f:FormData){const a=await requireOwner();try{return {error:'',result:await paymentTest(a.tenantId)}}catch(e){return {error:error(e),result:''}}}
export async function quoteShipping(_: {error:string;quotes:Quote[]},f:FormData){const a=await requireOwner();try{return {error:'',quotes:await shippingTest(a.tenantId,{from:String(f.get('from')??'').replace(/\D/g,''),to:String(f.get('to')??'').replace(/\D/g,''),width:Number(f.get('width')),height:Number(f.get('height')),length:Number(f.get('length')),weight:Number(f.get('weight')),value:Number(f.get('value'))})}}catch(e){return {error:error(e),quotes:[]}}}
