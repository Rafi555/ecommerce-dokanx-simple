import 'server-only';
import {createCipheriv,createDecipheriv,createHash,randomBytes,randomUUID} from 'node:crypto';
import {readFile,mkdir,writeFile,rename,open} from 'node:fs/promises';
import path from 'node:path';
import {IntegrationError} from '@/integrations/core';

type Stored={cipher:string;iv:string;tag:string;updatedAt:string};
export type SteadfastSettings={baseUrl:string;apiKey:string;secretKey:string;webhookToken:string};
const KEY='steadfast-config-v1';
function encryptionKey(){
 const secret=process.env.SESSION_SECRET||'';
 if(secret.length<48)throw new IntegrationError('Owner SESSION_SECRET (48+ characters) must be configured to encrypt provider credentials',503);
 return createHash('sha256').update('zymerce:provider-encryption:v1\0').update(secret).digest();
}
function file(){return path.resolve(process.cwd(),process.env.DATA_DIRECTORY||'./data','integrations-secure.json')}
export function validBase(value:string){
 let url:URL;try{url=new URL(value)}catch{throw new IntegrationError('Invalid Steadfast Base URL',422)}
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname.replace(/\/$/,'')!=='/api/v1'||url.hostname!=='portal.packzy.com'||url.port)throw new IntegrationError('Steadfast Base URL must be https://portal.packzy.com/api/v1',422);
 return 'https://portal.packzy.com/api/v1';
}
function seal(value:SteadfastSettings):Stored{
 const iv=randomBytes(12);const cipher=createCipheriv('aes-256-gcm',encryptionKey(),iv);
 const encrypted=Buffer.concat([cipher.update(JSON.stringify(value),'utf8'),cipher.final()]);
 return {iv:iv.toString('base64'),cipher:encrypted.toString('base64'),tag:cipher.getAuthTag().toString('base64'),updatedAt:new Date().toISOString()};
}
function unseal(record:Stored):SteadfastSettings{
 try{const decipher=createDecipheriv('aes-256-gcm',encryptionKey(),Buffer.from(record.iv,'base64'));decipher.setAuthTag(Buffer.from(record.tag,'base64'));return JSON.parse(Buffer.concat([decipher.update(Buffer.from(record.cipher,'base64')),decipher.final()]).toString('utf8')) as SteadfastSettings}catch{throw new IntegrationError('Saved Steadfast credentials could not be decrypted. Check SESSION_SECRET.',503)}
}
async function readStored():Promise<Stored|null>{
 if(process.env.DATA_DRIVER==='mysql')return (await import('./mysql-doc')).mysqlGetDocument<Stored>(KEY);
 try{return JSON.parse(await readFile(file(),'utf8')) as Stored}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return null;throw e}
}
async function saveStored(value:Stored|null){
 if(process.env.DATA_DRIVER==='mysql'){
   if(value)await (await import('./mysql-doc')).mysqlPutDocument(KEY,value);
   else await (await import('./steadfast-mysql-delete')).deleteSteadfastDocument(KEY);
   return;
 }
 const target=file();await mkdir(path.dirname(target),{recursive:true});
 const tmp=target+'.'+randomUUID()+'.tmp';const handle=await open(tmp,'wx',0o600);
 try{await handle.writeFile(JSON.stringify(value));await handle.sync()}finally{await handle.close()}
 await rename(tmp,target);
}
export async function getSteadfastSettings():Promise<SteadfastSettings>{const stored=await readStored();if(!stored)throw new IntegrationError('Connect Steadfast in Settings first',412);return unseal(stored)}
export async function steadfastStatus(){const stored=await readStored();if(!stored)return {configured:false,baseUrl:'https://portal.packzy.com/api/v1',updatedAt:null};const config=unseal(stored);return {configured:true,baseUrl:config.baseUrl,apiKeyHint:'••••'+config.apiKey.slice(-4),updatedAt:stored.updatedAt,webhookConfigured:!!config.webhookToken}}
export async function saveSteadfastSettings(baseUrl:string,apiKey:string,secretKey:string){
 const cleanBase=validBase(baseUrl);const key=apiKey.trim(),secret=secretKey.trim();
 if(!key||!secret||key.length>256||secret.length>256)throw new IntegrationError('Both API Key and Secret Key are required',422);
 const current=await readStored();const previous=current?unseal(current):null;
 await saveStored(seal({baseUrl:cleanBase,apiKey:key,secretKey:secret,webhookToken:previous?.webhookToken||randomBytes(32).toString('base64url')}));
}
export async function clearSteadfastSettings(){await saveStored(null)}
export async function steadfastWebhookSecret(){const stored=await readStored();return stored?unseal(stored).webhookToken:null}
