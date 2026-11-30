// Local backup only. No upload, deletion, overwrite, or persistence of administrator credentials.
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {readFile,mkdir,rename,unlink,writeFile,chmod} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {homedir} from 'node:os';
import {join,resolve,relative,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseEnv} from 'node:util';
const root=fileURLToPath(new URL('../',import.meta.url));
const env=parseEnv(await readFile(join(root,'.env'),'utf8'));
const u=new URL(env.APP_DATABASE_URL??'');
if(env.ADEGA_LOCAL_AUTH!=='1'||u.hostname!=='127.0.0.1'||u.port!=='5432'||u.pathname!=='/adega_dev'||u.username!=='adega_app'||!process.stdin.isTTY)throw new Error('Banco de desenvolvimento nativo e CMD interativo necessários.');
const dir=resolve(process.env.ADEGA_BACKUP_DIR||join(homedir(),'.adega-backups'));
const rel=relative(root,dir);if(!rel||(!rel.startsWith('..')&&!isAbsolute(rel)))throw new Error('A pasta de backup deve ficar fora do repositório.');
const rl=createInterface({input:process.stdin,output:new Writable({write(_c,_e,cb){cb()}}),terminal:true});
process.stdout.write('Senha do usuário postgres (da instalação): ');
let password;try{password=await rl.question('')}finally{rl.close();process.stdout.write('\n')}
if(!password)throw new Error('Senha necessária.');
const bin=process.env.PG_BIN_DIR||join(process.env.ProgramFiles||'C:\\Program Files','PostgreSQL','16','bin');
function run(exe,args,childEnv){return new Promise((ok,fail)=>{const p=spawn(join(bin,exe+'.exe'),args,{stdio:['ignore','ignore','inherit'],env:childEnv,windowsHide:true});p.on('error',fail);p.on('exit',code=>code===0?ok():fail(new Error(exe+' falhou ('+code+')')))})}
await mkdir(dir,{recursive:true,mode:0o700});
const name='adega-dev-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID()+'.dump';
const final=join(dir,name),partial=final+'.partial';
try{
 const childEnv={...process.env,PGPASSWORD:password,PGCONNECT_TIMEOUT:'10'};
 await run('pg_dump',['--host=127.0.0.1','--port=5432','--username=postgres','--no-password','--format=custom','--file='+partial,'adega_dev'],childEnv);
 await chmod(partial,0o600);
 await run('pg_restore',['--list',partial],process.env);
 const digest=createHash('sha256');for await(const chunk of createReadStream(partial))digest.update(chunk);
 const sum=digest.digest('hex');
 await rename(partial,final);
 await writeFile(final+'.sha256',sum+'  '+name+'\n',{flag:'wx',mode:0o600});
 console.log('Backup criado e arquivo reconhecido pelo pg_restore: '+final);
 console.log('SHA-256: '+sum);
 console.log('A listagem não substitui um teste de restauração. Guarde o backup e a chave TOTP do .env separadamente, com acesso restrito.');
}catch(e){await unlink(partial).catch(()=>{});console.error('Backup não concluído. Confira os binários PostgreSQL 16 e a senha. '+(e.code??''));process.exitCode=1}
