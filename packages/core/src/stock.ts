// Pure rules only. The future database service must enforce them atomically.
export type Stock = Readonly<{ onHand: bigint; reserved: bigint }>;
function validate(s: Stock) { if(s.onHand < 0n || s.reserved < 0n || s.reserved > s.onHand) throw new RangeError('Invalid stock'); }
function quantity(q: bigint) { if(q <= 0n) throw new RangeError('Invalid quantity'); }
export function reserve(s: Stock, q: bigint): Stock { validate(s); quantity(q); if(s.onHand-s.reserved<q) throw new RangeError('Insufficient stock'); return {...s,reserved:s.reserved+q}; }
export function release(s: Stock,q: bigint): Stock { validate(s); quantity(q); if(s.reserved<q) throw new RangeError('Insufficient reservation'); return {...s,reserved:s.reserved-q}; }
export function fulfill(s: Stock,q: bigint): Stock { const next=release(s,q); return {onHand:next.onHand-q,reserved:next.reserved}; }
export function units(q: bigint, factor: bigint): bigint { quantity(q); quantity(factor); return q*factor; }
