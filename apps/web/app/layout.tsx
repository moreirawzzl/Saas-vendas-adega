import type {Metadata} from 'next';
import type {ReactNode} from 'react';
import '../../../packages/ui/tokens.css';
import './globals.css';
import './workspace.css';
import {Shell} from './shell';
import {auth} from '../auth';
import {authEnabled} from '../lib/db';
export const metadata:Metadata={title:'Adega | Gestão inteligente',description:'Ferramentas para gestão comercial de adegas',robots:{index:false,follow:false}};
export default async function RootLayout({children}:{children:ReactNode}){const session=authEnabled()?await auth():null;const u=session?.user;return <html lang="pt-BR"><body><Shell environment={process.env.NODE_ENV==='production'?(process.env.ADEGA_RELEASE_MODE==='production'?'Produção':'Homologação'):'Ambiente local'} access={u?{role:u.role,canSell:u.canSell,canViewOwnSales:u.canViewOwnSales}:null}>{children}</Shell></body></html>}
