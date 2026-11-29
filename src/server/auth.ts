import 'server-only';
import {createHmac, timingSafeEqual, scryptSync} from 'node:crypto';
import type {NextRequest} from 'next/server';
import {cookies} from 'next/headers';

const COOKIE='zymerce_owner';
const EXPIRY=8*60*60;
function config(){const secret=process.env.SESSION_SECRET||'';if(secret.length<48)throw Error('SESSION_SECRET must be at least 48 characters');return secret;}
function sign(payload:string){return createHmac('sha256',config()).update(payload).digest('base64url');}
function equal(a:string,b:string){const aa=Buffer.from(a),bb=Buffer.from(b);return aa.length===bb.length&&timingSafeEqual(aa,bb);}
export function verifyCredentials(email:string,password:string){
 const expected=(process.env.ADMIN_EMAIL||'').trim().toLowerCase();const stored=process.env.ADMIN_PASSWORD_SCRYPT||'';
 const [salt,hash]=stored.split(':');if(!expected||!salt||!hash||!email||!password)return false;
 let calculated:Buffer;try{calculated=scryptSync(password,salt,64)}catch{return false}
 return equal(email.trim().toLowerCase(),expected)&&equal(calculated.toString('hex'),hash);
}
export function createSession(){const expires=Math.floor(Date.now()/1000)+EXPIRY;const payload=`owner.${expires}`;return `${payload}.${sign(payload)}`}
export function sessionValid(value?:string){if(!value)return false;const parts=value.split('.');if(parts.length!==3||parts[0]!=='owner')return false;
 const expiry=Number(parts[1]);if(!Number.isSafeInteger(expiry)||expiry<Math.floor(Date.now()/1000))return false;
 const payload=`owner.${parts[1]}`;return equal(sign(payload),parts[2]);}
export function ownerFromRequest(req:NextRequest){return sessionValid(req.cookies.get(COOKIE)?.value)}
export async function currentOwner(){const jar=await cookies();return sessionValid(jar.get(COOKIE)?.value)}
export function setOwnerCookie(value:string){return {name:COOKIE,value,httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict' as const,path:'/',maxAge:EXPIRY}}
export function ownerCookieName(){return COOKIE}
export function requireOwner(req:NextRequest){if(!ownerFromRequest(req))throw Object.assign(new Error('Owner login required'),{status:401});}
export function sameOrigin(req:NextRequest){const origin=req.headers.get('origin');const configured=process.env.PUBLIC_BASE_URL;
 if(!origin||!configured||new URL(origin).origin!==new URL(configured).origin)throw Object.assign(new Error('Same-origin request required'),{status:403});
 const site=req.headers.get('sec-fetch-site');if(site&&site!=='same-origin'&&site!=='none')throw Object.assign(new Error('Cross-site request denied'),{status:403});
}
export function ownerWrite(req:NextRequest){requireOwner(req);sameOrigin(req)}
