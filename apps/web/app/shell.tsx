'use client';
import {useEffect,useState,type ReactNode} from 'react';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
const nav=[{href:'/painel',name:'Visão geral',icon:'▦'},{href:'/pdv',name:'Ponto de venda',icon:'▤'},{href:'/produtos',name:'Produtos',icon:'□'},{href:'/estoque',name:'Estoque',icon:'▥'},{href:'/vendas',name:'Vendas',icon:'≡'},{href:'/financeiro/calculadora',name:'Calculadora financeira',icon:'▧'}];
export function Shell({children}:{children:ReactNode}){
 const current=usePathname();const [dark,setDark]=useState(false);
 useEffect(()=>{let stored:string|null=null;try{stored=localStorage.getItem('adega-theme')}catch{};setDark(stored==='dark'||(stored===null&&matchMedia('(prefers-color-scheme: dark)').matches))},[]);
 useEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'light'},[dark]);
 function toggle(){const next=!dark;setDark(next);try{localStorage.setItem('adega-theme',next?'dark':'light')}catch{}}
 return <div className="shell"><a className="skip" href="#main">Ir para conteúdo</a><aside className="sidebar"><Link className="brand" href="/"><span className="brandmark">A</span><span>ADEGA<span className="brand-sub">GESTÃO INTELIGENTE</span></span></Link><div className="nav-label">ESPAÇO DE TRABALHO</div><nav aria-label="Principal">{(current==='/login'?nav.filter(item=>item.href==='/financeiro/calculadora'):nav).map(item=><Link key={item.href} href={item.href} aria-current={current===item.href?'page':undefined} className={current===item.href?'nav active':'nav'}><span aria-hidden="true">{item.icon}</span>{item.name}</Link>)}</nav><div className="sidebar-bottom"><span className="small">Versão de desenvolvimento</span><strong>0.0.4</strong></div></aside><section className="workspace"><header className="topbar"><div><span className="eyebrow">PLATAFORMA DE GESTÃO</span><span className="top-title">Gestão da adega</span></div><button className="secondary" onClick={toggle} aria-pressed={dark}>{dark?'Tema claro':'Tema escuro'}</button></header><main id="main" className="main">{children}</main><footer> ADEGA · Ambiente local de desenvolvimento</footer></section></div>
}
