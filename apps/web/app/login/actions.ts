'use server';
import {AuthError} from 'next-auth';
import {redirect} from 'next/navigation';
import {signIn} from '../../auth';
import {authEnabled} from '../../lib/db';
export async function loginAction(form:FormData){
 if(!authEnabled())redirect('/login?erro=1');
 const tenant=form.get('tenant'),email=form.get('email'),password=form.get('password'),otp=form.get('otp');
 if([tenant,email,password,otp].some(v=>typeof v!=='string'))redirect('/login?erro=1');
 try{await signIn('credentials',{tenant,email,password,otp,redirectTo:'/painel'})}catch(e){if(e instanceof AuthError)redirect('/login?erro=1');throw e}
}
