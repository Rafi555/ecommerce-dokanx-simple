import {mkdir,readFile,writeFile,rename,open,rm} from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import type {CommerceDB,Command} from './model';
import {sampleCommerce} from './seed';
import {execute} from './engine';

/** JSON dev adapter. Only one document is written per transaction (atomic rename). */
const location=()=>path.resolve(process.cwd(),process.env.DATA_DIRECTORY||'./data','commerce.json');
const wait=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function load():Promise<CommerceDB>{const file=location();try{return JSON.parse(await readFile(file,'utf8')) as CommerceDB}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;await mkdir(path.dirname(file),{recursive:true});const seed=sampleCommerce();try{const f=await open(file,'wx');try{await f.writeFile(JSON.stringify(seed,null,2));await f.sync()}finally{await f.close()}}catch(err){if((err as NodeJS.ErrnoException).code!=='EEXIST')throw err}return JSON.parse(await readFile(file,'utf8')) as CommerceDB}}
async function locked<T>(callback:()=>Promise<T>):Promise<T>{const lock=location()+'.lock';await mkdir(path.dirname(lock),{recursive:true});let acquired=false;for(let i=0;i<100;i++){try{await mkdir(lock);acquired=true;break}catch(e){if((e as NodeJS.ErrnoException).code!=='EEXIST')throw e;await wait(35)}}if(!acquired)throw new Error('JSON storage busy; retry request');try{return await callback()}finally{await rm(lock,{recursive:true,force:true})}}
export async function getCommerce(){if(process.env.NODE_ENV==='production'&&process.env.DATA_DRIVER!=='mysql')throw Error('Production requires DATA_DRIVER=mysql');return process.env.DATA_DRIVER==='mysql'?(await import('../server/mysql-doc')).mysqlGetCommerce():load()}
export async function mutateCommerce(cmd:Command){if(process.env.NODE_ENV==='production'&&process.env.DATA_DRIVER!=='mysql')throw Error('Production requires MySQL');if(process.env.DATA_DRIVER==='mysql')return (await import('../server/mysql-doc')).mysqlMutateCommerce(cmd);return locked(async()=>{const before=await load(),next=execute(before,cmd);if(next.db!==before){const file=location(),tmp=`${file}.${randomUUID()}.tmp`;const f=await open(tmp,'wx',0o600);try{await f.writeFile(JSON.stringify(next.db,null,2));await f.sync()}finally{await f.close()}await rename(tmp,file)}return {result:next.result,db:next.db}})}
