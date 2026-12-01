import {randomUUID} from 'node:crypto';
import {notFound} from 'next/navigation';
import {publicCatalog} from '../../../lib/storefront';
import {Store} from './store';
export const dynamic='force-dynamic';
export const metadata={title:'Loja virtual | Adega',robots:{index:false,follow:false}};
export default async function Page({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;const catalog=await publicCatalog(slug);if(!catalog)notFound();
 return <Store key={slug} slug={slug} name={catalog.name} items={catalog.items} requestId={randomUUID()}/>;
}
