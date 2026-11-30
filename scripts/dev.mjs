import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root=fileURLToPath(new URL('../',import.meta.url));
const envFile=resolve(root,'.env');
if(existsSync(envFile)) process.loadEnvFile(envFile);
// Load .env in the parent, without Node CLI flags inherited by Next workers.
const child=spawn(process.execPath,[resolve(root,'node_modules/next/dist/bin/next'),'dev','apps/web','--hostname','127.0.0.1',...process.argv.slice(2)],{cwd:root,env:process.env,stdio:'inherit'});
child.on('error',err=>{console.error('Não foi possível iniciar o Next.js:',err.message);process.exitCode=1});
child.on('exit',(code,signal)=>{process.exitCode=code??(signal?1:0)});
