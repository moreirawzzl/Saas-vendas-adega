'use server';
import {finishEnrollment} from '../../lib/enrollment';
export async function activate(_: {error:string;ok:boolean},f:FormData){try{if(await finishEnrollment(f.get('invite'),f.get('password'),f.get('confirmation'),f.get('otp')))return {error:'',ok:true}}catch{}return {error:'Não foi possível ativar. Confira os dados, o código e a validade do convite. Aguarde alguns minutos após várias tentativas.',ok:false}}
