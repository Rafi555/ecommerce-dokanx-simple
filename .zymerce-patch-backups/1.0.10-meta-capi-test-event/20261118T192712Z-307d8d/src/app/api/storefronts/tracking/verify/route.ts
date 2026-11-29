import {NextRequest,NextResponse} from 'next/server';
import {ownerWrite} from '@/server/auth';
import {getMetaSecret} from '@/server/storefront-tracking';
import {listStorefronts} from '@/server/storefront-registry';
export const runtime='nodejs';export const dynamic='force-dynamic';

type MetaError={error?:{message?:unknown;type?:unknown;code?:unknown;error_subcode?:unknown;fbtrace_id?:unknown}};
/**
 * Show the diagnostic Meta returned without ever echoing our bearer token.
 * The GET below is deliberately read-only and cannot create conversions.
 */
function safeMetaDiagnostic(raw:string,token:string,status:number){
 let parsed:MetaError={};try{parsed=JSON.parse(raw) as MetaError}catch{/* Empty/non-JSON error: report status only. */}
 const error=parsed?.error;
 const code=typeof error?.code==='number'&&Number.isSafeInteger(error.code)?error.code:undefined;
 const subcode=typeof error?.error_subcode==='number'&&Number.isSafeInteger(error.error_subcode)?error.error_subcode:undefined;
 // Meta messages are untrusted external data. Remove secrets, links, and control characters.
 const message=typeof error?.message==='string'?error.message.slice(0,500):'';
 const clean=message.replaceAll(token,'[redacted]').replace(/EA[A-Za-z0-9_\-]{20,}/g,'[redacted]')
  .replace(/access_token\s*[=:]\s*[^\s&,;]+/gi,'access_token=[redacted]')
  .replace(/https?:\/\/\S+/g,'[link removed]').replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,220);
 const parts=[`Meta HTTP ${status}`];if(code!==undefined)parts.push(`code ${code}`);if(subcode!==undefined)parts.push(`subcode ${subcode}`);
 if(clean)parts.push(clean);
 return parts.join(' · ');
}

/** Read-only Graph API credential check. Never creates a conversion event. */
export async function POST(req:NextRequest){
 try{
  if(process.env.NODE_ENV==='production')ownerWrite(req);
  else{const base=new URL(process.env.PUBLIC_BASE_URL||'http://127.0.0.1:3000');if(process.env.COMMERCE_DEMO_ACCESS!=='enabled'||!['127.0.0.1','localhost'].includes(base.hostname)||req.headers.get('host')!==base.host||req.headers.get('origin')!==base.origin)throw Error('Local owner access required')}
  const b=await req.json() as {id?:string};if(!b.id||!(await listStorefronts()).some(s=>s.id===b.id))throw Error('Unknown storefront');
  const settings=await getMetaSecret(b.id);if(!settings?.token||!settings.pixelId)throw Error('Save Pixel ID and CAPI access token first');
  const r=await fetch(`https://graph.facebook.com/v25.0/${encodeURIComponent(settings.pixelId)}?fields=id`,{headers:{Authorization:`Bearer ${settings.token}`},cache:'no-store',signal:AbortSignal.timeout(5000)});
  if(!r.ok){const raw=await r.text();return NextResponse.json({ok:false,error:safeMetaDiagnostic(raw,settings.token,r.status)},{status:400})}
  const data=await r.json() as {id?:string};if(String(data.id)!==settings.pixelId)throw Error('Meta dataset ID mismatch');
  return NextResponse.json({ok:true,verified:true,detail:'Read-only Pixel ID lookup passed. Purchase CAPI delivery is not yet verified.'});
 }catch(e){return NextResponse.json({ok:false,error:e instanceof Error?e.message:'Connection check failed'},{status:400})}
}
