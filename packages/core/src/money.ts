// Integer cents and basis points: no floating point arithmetic.
export function roundRatio(n: bigint, d: bigint): bigint {
 if (d <= 0n) throw new RangeError('Invalid denominator');
 const sign = n < 0n ? -1n : 1n;
 const abs = n * sign;
 return sign * ((abs + d / 2n) / d);
}
export function discount(cents: bigint, basisPoints: bigint): bigint {
 if (cents < 0n || basisPoints < 0n || basisPoints > 10000n) throw new RangeError('Invalid discount');
 return roundRatio(cents * basisPoints, 10000n);
}
export function splitCents(total: bigint, weights: readonly bigint[]): bigint[] {
 if (total < 0n || !weights.length || weights.some(w => w < 0n)) throw new RangeError('Invalid allocation');
 const sum = weights.reduce((a,b) => a+b,0n);
 if (sum === 0n) throw new RangeError('Empty allocation');
 const parts = weights.map((weight,index) => ({index, value: total*weight/sum, remainder: total*weight%sum}));
 let remaining = total - parts.reduce((a,b) => a+b.value,0n);
 const order = [...parts].sort((a,b) => a.remainder === b.remainder ? a.index-b.index : a.remainder > b.remainder ? -1 : 1);
 for (const part of order) { if (remaining === 0n) break; part.value++; remaining--; }
 return parts.map(p=>p.value);
}
