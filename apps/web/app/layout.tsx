import type {Metadata} from 'next';
import type {ReactNode} from 'react';
import '../../../packages/ui/tokens.css';
import './globals.css';
import './workspace.css';
import {Shell} from './shell';
export const metadata:Metadata={title:'Adega | Gestão inteligente',description:'Ferramentas para gestão comercial de adegas',robots:{index:false,follow:false}};
export default function RootLayout({children}:{children:ReactNode}){return <html lang="pt-BR"><body><Shell>{children}</Shell></body></html>}
