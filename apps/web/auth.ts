import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import {login,resolveSession,revokeSession} from './lib/identity';
import {authEnabled} from './lib/db';
export const {handlers,auth,signIn,signOut}=NextAuth(()=>({
 secret:process.env.AUTH_SECRET,
 trustHost:true,
 useSecureCookies:process.env.NODE_ENV==='production',
 pages:{signIn:'/login'},
 session:{strategy:'jwt',maxAge:8*60*60},
 providers:[Credentials({
  credentials:{tenant:{},email:{},password:{},otp:{}},
  async authorize(credentials){if(!authEnabled())return null;return await login(credentials)}
 })],
 callbacks:{
  async jwt({token,user}){if(user&&'sid' in user&&typeof user.sid==='string')token.sid=user.sid;return token},
  async session({session,token}){const member=await resolveSession(token.sid);return {...session,user:member?{...member}:undefined} as typeof session}
 },
 events:{async signOut(message){if('token' in message)await revokeSession(message.token?.sid)}}
}));
