export function money(value:string|bigint){const n=BigInt(value),v=n<0n?-n:n;return (n<0n?'-':'')+new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(v/100n).replace(/,00$/,','+(v%100n).toString().padStart(2,'0'))}
export const date=(value:Date)=>new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(value);
export const paymentLabels:Record<string,string>={cash:'Dinheiro',pix:'Pix',credit:'Crédito',debit:'Débito'};
