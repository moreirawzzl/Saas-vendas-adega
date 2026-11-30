import {randomBytes} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
const secret=()=>randomBytes(32).toString('hex');
const admin=secret(),app=secret(),auth=secret();
const lines={ADEGA_LOCAL_AUTH:'1',AUTH_SECRET:secret(),ADEGA_TOTP_KEY:secret(),AUTH_URL:'http://localhost:3000',POSTGRES_PASSWORD:admin,MIGRATION_DATABASE_URL:'postgresql://adega_local_admin:'+admin+'@127.0.0.1:54329/adega_dev',APP_DATABASE_URL:'postgresql://adega_app:'+app+'@127.0.0.1:54329/adega_dev',AUTH_DATABASE_URL:'postgresql://adega_auth:'+auth+'@127.0.0.1:54329/adega_dev'};
try{await writeFile(new URL('../.env',import.meta.url),Object.entries(lines).map(([k,v])=>k+'='+v).join('\n')+'\n',{flag:'wx',mode:0o600});console.log('.env criado com segredos aleatórios. Não compartilhe.')}catch(e){if(e.code==='EEXIST'){console.log('.env já existe; mantido sem alterações.')}else throw e}
