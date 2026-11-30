import {randomBytes,createHmac,createHash,createCipheriv,createDecipheriv,timingSafeEqual} from 'node:crypto';
import {hash,verify,Algorithm,Version} from '@node-rs/argon2';
const opts={algorithm:Algorithm.Argon2id,version:Version.V0x13,memoryCost:65536,timeCost:3,parallelism:1,outputLen:32};
export async function hashPassword(password){if(typeof password!=='string'||password.length<12||Buffer.byteLength(password)>512)throw new Error('Senha deve ter pelo menos 12 caracteres e até 512 bytes.');return hash(password,opts)}
export async function verifyPassword(encoded,password){if(typeof password!=='string'||Buffer.byteLength(password)>512)return false;try{return await verify(encoded,password,opts)}catch{return false}}
export function newSecret(){return randomBytes(20)}
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32(bytes){let value=0,bits=0,out='';for(const b of bytes){value=(value<<8)|b;bits+=8;while(bits>=5){out+=alphabet[(value>>>(bits-5))&31];bits-=5}}if(bits)out+=alphabet[(value<<(5-bits))&31];return out}
export function totp(secret,step){const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(step));const digest=createHmac('sha1',secret).update(counter).digest();const i=digest[19]&15;return String((digest.readUInt32BE(i)&0x7fffffff)%1000000).padStart(6,'0')}
export function matchTotp(secret,code,now=Date.now()){if(typeof code!=='string'||!/^\d{6}$/.test(code))return null;const step=Math.floor(now/30000);for(const s of [step,step-1,step+1]){if(s>=0&&timingSafeEqual(Buffer.from(totp(secret,s)),Buffer.from(code)))return s}return null}
function key(raw){if(typeof raw!=='string'||!(/^[0-9a-f]{64}$/i.test(raw)))throw new Error('ADEGA_TOTP_KEY must be 32 random bytes in hex');return Buffer.from(raw,'hex')}
export function encryptTotp(secret,rawKey,accountId){const iv=randomBytes(12);const cipher=createCipheriv('aes-256-gcm',key(rawKey),iv);cipher.setAAD(Buffer.from(accountId));const encrypted=Buffer.concat([cipher.update(secret),cipher.final()]);return [iv,cipher.getAuthTag(),encrypted].map(b=>b.toString('base64url')).join('.')}
export function decryptTotp(value,rawKey,accountId){const parts=value.split('.');if(parts.length!==3)throw new Error('Invalid ciphertext');const [iv,tag,encrypted]=parts.map(p=>Buffer.from(p,'base64url'));if(iv.length!==12||tag.length!==16||encrypted.length!==20)throw new Error('Invalid ciphertext');const cipher=createDecipheriv('aes-256-gcm',key(rawKey),iv);cipher.setAAD(Buffer.from(accountId));cipher.setAuthTag(tag);return Buffer.concat([cipher.update(encrypted),cipher.final()])}
export function newSessionToken(){return randomBytes(32).toString('base64url')}
export function digest(value){return createHash('sha256').update(value).digest('hex')}
export function normalizeLogin(slug,email){const tenant=typeof slug==='string'?slug.trim().toLowerCase():'';const address=typeof email==='string'?email.trim().toLowerCase():'';if(!/^[a-z0-9][a-z0-9-]{1,62}$/.test(tenant)||address.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(address))return null;return {tenant,email:address}}
