export const orderTransitions={pending:['confirmed','cancelled'],confirmed:['cancelled'],cancelled:[],completed:[]} as const;
export function canTransition(from:string,to:string){return (orderTransitions[from as keyof typeof orderTransitions] as readonly string[]|undefined)?.includes(to)??false}
export function orderCartMatches(expected:{id:string;quantity:number}[],actual:{id:string;quantity:number}[]){
 const sorted=(items:{id:string;quantity:number}[])=>items.map(x=>[x.id,x.quantity] as const).sort((a,b)=>a[0].localeCompare(b[0]));
 return JSON.stringify(sorted(expected))===JSON.stringify(sorted(actual));
}
