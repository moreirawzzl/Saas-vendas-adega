import {ContactDirectory} from '../contact-directory';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<{editar?:string;q?:string}>}){const q=await searchParams;return <ContactDirectory kind="customer" edit={typeof q.editar==='string'?q.editar:undefined} query={typeof q.q==='string'?q.q:undefined}/>}
