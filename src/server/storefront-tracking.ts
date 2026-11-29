import 'server-only';
import {createCipheriv,createDecipheriv,createHash,randomBytes} from 'node:crypto';
import {readDocument,writeDocument} from './document-store';
export type MetaPublicSettings={pixelId:string;browserEnabled:boolean;capiEnabled:boolean;configured:boolean;tokenHint:string;updatedAt:string|null};
type Stored={pixelId:string;browserEnabled:boolean;capiEnabled:boolean;sealedToken?:{iv:string;cipher:string;tag:string};updatedAt:string};
const DOC='storefront-meta-tracking-v1',FILE='storefront-meta-tracking-v1.json';
const validPixel=(value:string)=>!value||/^\d{6,30}$/.test(value);
function key(){const secret=process.env.SESSION_SECRET||'';if(secret.length<48)throw Error('SESSION_SECRET must be 48+ characters to encrypt Meta credentials');return createHash('sha256').update('zymerce:meta-token:v1\0').update(secret).digest()}
function seal(token:string){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key(),iv);const encrypted=Buffer.concat([c.update(token,'utf8'),c.final()]);return {iv:iv.toString('base64'),cipher:encrypted.toString('base64'),tag:c.getAuthTag().toString('base64')}}
function unseal(x:NonNullable<Stored['sealedToken']>){const d=createDecipheriv('aes-256-gcm',key(),Buffer.from(x.iv,'base64'));d.setAuthTag(Buffer.from(x.tag,'base64'));return Buffer.concat([d.update(Buffer.from(x.cipher,'base64')),d.final()]).toString('utf8')}
async function readAll(){return await readDocument<Record<string,Stored>>(FILE,DOC)||{}}
function publicValue(s?:Stored):MetaPublicSettings{return {pixelId:s?.pixelId||'',browserEnabled:!!s?.browserEnabled,capiEnabled:!!s?.capiEnabled,configured:!!s?.sealedToken,tokenHint:s?.sealedToken?'Stored securely':'',updatedAt:s?.updatedAt||null}}
export async function getMetaPublic(id:string){return publicValue((await readAll())[id])}
export async function getMetaSecret(id:string){const s=(await readAll())[id];return s?.sealedToken?{...publicValue(s),token:unseal(s.sealedToken)}:null}
export async function putMetaSettings(id:string,data:Record<string,unknown>){const pixelId=String(data.pixelId||'').trim(),token=String(data.token||'').trim();if(!validPixel(pixelId))throw Error('Pixel/Dataset ID must be 6–30 digits');if(token.length>2000||(/[\x00-\x1f]/.test(token)))throw Error('Invalid access token');const all=await readAll(),old=all[id];const browserEnabled=data.browserEnabled===true,capiEnabled=data.capiEnabled===true;const sealedToken=token?seal(token):old?.sealedToken;
 if((browserEnabled||capiEnabled)&&!pixelId)throw Error('Set a Pixel ID before enabling tracking');if(capiEnabled&&!sealedToken)throw Error('Set a server-side CAPI access token before enabling CAPI');
 all[id]={pixelId,browserEnabled,capiEnabled,sealedToken,updatedAt:new Date().toISOString()};await writeDocument(FILE,DOC,all);return publicValue(all[id])}
