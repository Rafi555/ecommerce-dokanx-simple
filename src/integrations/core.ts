/** M4 provider boundary. No vendor secrets or HTTP destinations are accepted from a browser. */
import {createHmac,timingSafeEqual} from 'node:crypto';
export type Provider='fastsmsbd'|'sslcommerz'|'steadfast'|'pathao'|'redx'|'carrybee'|'meta';
export class IntegrationError extends Error{constructor(message:string,public status=400){super(message);this.name='IntegrationError'}}
export const must=(value:string|undefined,name:string)=>{if(!value)throw new IntegrationError(`${name} not configured`,412);return value};
export function bdPhone(value:string){const raw=value.replace(/[\s()+-]/g,'');const local=raw.startsWith('880')?'0'+raw.slice(3):raw; if(!/^01[3-9]\d{8}$/.test(local))throw new IntegrationError('Invalid Bangladesh mobile number');return local}
export function enabled(){return process.env.INTEGRATIONS_MODE==='sandbox'&&process.env.NODE_ENV!=='production'}
export function requireSandbox(){if(!enabled())throw new IntegrationError('Integration calls disabled. Set INTEGRATIONS_MODE=sandbox in local development.',403)}
export async function requestJson(url:string,init:RequestInit={}){const response=await fetch(url,{...init,signal:AbortSignal.timeout(12000),cache:'no-store'});const text=await response.text();let result:unknown;try{result=JSON.parse(text)}catch{throw new IntegrationError('Provider returned unexpected response',502)}if(!response.ok)throw new IntegrationError(`Provider HTTP ${response.status}`,502);return result}
export function metaSignature(raw:string,signature:string|null,secret:string){if(!signature?.startsWith('sha256='))return false;const expected=createHmac('sha256',secret).update(raw).digest('hex');const supplied=signature.slice(7);if(!/^[a-f0-9]{64}$/i.test(supplied))return false;return timingSafeEqual(Buffer.from(expected,'hex'),Buffer.from(supplied,'hex'))}
export function safeError(error:unknown){return error instanceof IntegrationError?error.message:'External integration failed. Check server logs.'}
