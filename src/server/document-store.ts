import 'server-only';
import {readFile,mkdir,open,rename} from 'node:fs/promises';import {randomUUID} from 'node:crypto';import path from 'node:path';
import {mysqlGetDocument,mysqlPutDocument} from './mysql-doc';
const file=(name:string)=>path.resolve(process.cwd(),process.env.DATA_DIRECTORY||'./data',name);
export async function readDocument<T>(name:string,id:string):Promise<T|null>{if(process.env.DATA_DRIVER==='mysql')return mysqlGetDocument<T>(id);try{return JSON.parse(await readFile(file(name),'utf8')) as T}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return null;throw e}}
export async function writeDocument<T>(name:string,id:string,doc:T){if(process.env.DATA_DRIVER==='mysql')return mysqlPutDocument(id,doc);const target=file(name);await mkdir(path.dirname(target),{recursive:true});const tmp=`${target}.${randomUUID()}.tmp`;const handle=await open(tmp,'wx',0o600);try{await handle.writeFile(JSON.stringify(doc,null,2));await handle.sync()}finally{await handle.close()}await rename(tmp,target)}
