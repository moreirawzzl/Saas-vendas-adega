import {randomBytes,createHash} from 'node:crypto';
export const newReceiptTicket=()=>randomBytes(32).toString('base64url');
export function receiptDigest(ticket:string):string|null{return typeof ticket==='string'&&/^[A-Za-z0-9_-]{43}$/.test(ticket)?createHash('sha256').update(ticket).digest('hex'):null}
