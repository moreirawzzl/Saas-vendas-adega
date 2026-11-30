import 'next-auth';
declare module 'next-auth' {
 interface Session { user?: {id:string;tenantId:string;role:string;tenantName:string} }
 interface User { sid?:string }
}
