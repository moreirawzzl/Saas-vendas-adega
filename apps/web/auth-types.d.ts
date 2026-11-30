import 'next-auth';
declare module 'next-auth' {
 interface Session { user?: {id:string;tenantId:string;role:string;tenantName:string;canSell:boolean;canViewOwnSales:boolean;sessionVersion:number;displayName:string} }
 interface User { sid?:string }
}
