import { roundRatio } from './money.ts';
export type PricingInput = Readonly<{ costCents: bigint; saleCents: bigint; discountBps: bigint; feeBps: bigint; commissionBps: bigint; quantity: bigint; fixedCents: bigint; targetMarginBps: bigint }>;
const rate = (n: bigint) => n >= 0n && n <= 10000n;
const MAX = 100000000000n;
export function calculatePricing(x: PricingInput) {
 if ([x.costCents,x.saleCents,x.fixedCents].some(v=>v<0n||v>MAX) || x.quantity<1n || x.quantity>1000000n || ![x.discountBps,x.feeBps,x.commissionBps,x.targetMarginBps].every(rate) || x.feeBps+x.commissionBps>=10000n) throw new RangeError('Valores fora dos limites');
 const gross = x.saleCents*x.quantity;
 const discount = roundRatio(gross*x.discountBps,10000n);
 const revenue = gross-discount;
 const fees = roundRatio(revenue*x.feeBps,10000n);
 const commission = roundRatio(revenue*x.commissionBps,10000n);
 const cost = x.costCents*x.quantity;
 const contribution = revenue-fees-commission-cost;
 const net = contribution-x.fixedCents;
 const marginBps = revenue===0n?null:roundRatio(net*10000n,revenue);
 const unitRevenue = x.saleCents-roundRatio(x.saleCents*x.discountBps,10000n);
 const unitContribution = unitRevenue-roundRatio(unitRevenue*x.feeBps,10000n)-roundRatio(unitRevenue*x.commissionBps,10000n)-x.costCents;
 // Exact monotonicity can fail by one cent near two independently rounded fees.
 // Conservative upper bound on break-even quantity accounts for rounding loss of all 3 rates.
 const ceil = (a:bigint,b:bigint)=>(a+b-1n)/b;
 const D=10000n;
 const keep = D-x.feeBps-x.commissionBps;
 const slope = x.saleCents*(D-x.discountBps)*keep-x.costCents*D*D;
 const breakEven = slope>0n?ceil((x.fixedCents+2n)*D*D,slope):null;
 // Conservative price target for a single unit, excluding fixed costs; round up, allow fee rounding.
 const denom = (D-x.discountBps)*(keep-x.targetMarginBps);
 const targetPrice = denom>0n?ceil((x.costCents+2n)*D*D,denom):null;
 return {gross,discount,revenue,fees,commission,cost,contribution,net,marginBps,unitContribution,breakEven,targetPrice};
}
export function parseHundredths(s: string): bigint {
 const normalized=s.trim().replace(',','.');
 if(!/^\d{1,10}(\.\d{1,2})?$/.test(normalized)) throw new RangeError('Informe um valor positivo com até duas casas decimais.');
 const [whole,fraction='']=normalized.split('.');
 return BigInt(whole!)*100n+BigInt(fraction.padEnd(2,'0'));
}
