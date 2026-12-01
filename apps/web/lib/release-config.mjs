const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v);
export function releaseConfig(env){
 const mode=env.ADEGA_RELEASE_MODE,errors=[];
 if(!['staging','production'].includes(mode))errors.push('ADEGA_RELEASE_MODE');
 if(mode==='production'&&env.ADEGA_COMMERCIAL_APPROVED!=='1')errors.push('ADEGA_COMMERCIAL_APPROVED');
 if(env.ADEGA_LOCAL_AUTH==='1'||env.ADEGA_E2E==='1'||env.MIGRATION_DATABASE_URL)errors.push('administrative/development environment');
 if(!hex(env.AUTH_SECRET)||!hex(env.ADEGA_TOTP_KEY)||env.AUTH_SECRET===env.ADEGA_TOTP_KEY||new Set(env.AUTH_SECRET||'').size<12||new Set(env.ADEGA_TOTP_KEY||'').size<12)errors.push('distinct random secrets');
 let origin;
 try{const u=new URL(env.AUTH_URL);if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash||!u.hostname.includes('.')||['localhost','127.0.0.1'].includes(u.hostname)||u.hostname.endsWith('.local'))throw Error();origin=u.origin;}catch{errors.push('AUTH_URL HTTPS')}
 const urls=[];
 for(const [key,role] of [['APP_DATABASE_URL','adega_app'],['AUTH_DATABASE_URL','adega_auth']]){
  try{const u=new URL(env[key]);if(!['postgres:','postgresql:'].includes(u.protocol)||u.username!==role||!u.password||!u.hostname||u.searchParams.getAll('sslmode').length!==1||u.searchParams.get('sslmode')!=='verify-full'||u.searchParams.has('sslrootcert')||u.searchParams.has('uselibpqcompat')||[...u.searchParams.keys()].some(k=>k!=='sslmode')||!u.pathname.slice(1))throw Error();urls.push(u);}catch{errors.push(key+' (separate role, verified TLS)')}
 }
 if(urls.length===2&&(urls[0].host!==urls[1].host||urls[0].pathname!==urls[1].pathname||urls[0].password===urls[1].password))errors.push('same database, separate passwords');
 if(env.ADEGA_RECEIPT_ORIGIN&&env.ADEGA_RECEIPT_ORIGIN!==origin)errors.push('ADEGA_RECEIPT_ORIGIN');
 return {ok:errors.length===0,errors,origin,mode};
}
