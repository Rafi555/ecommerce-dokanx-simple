import {NextRequest,NextResponse} from 'next/server';
import {createHash,randomUUID} from 'node:crypto';
import {ownerWrite} from '@/server/auth';
import {getMetaSecret} from '@/server/storefront-tracking';
import {listStorefronts} from '@/server/storefront-registry';
export const runtime='nodejs';export const dynamic='force-dynamic';
type MetaError={error?:{message?:unknown;code?:unknown;error_subcode?:unknown}};
function safeMetaError(raw:string,token:string,status:number){
 let parsed:MetaError={};try{parsed=JSON.parse(raw) as MetaError}catch{}
 const err=parsed?.error;
 const code=typeof err?.code==='number'&&Number.isSafeInteger(err.code)?err.code:undefined;
 const subcode=typeof err?.error_subcode==='number'&&Number.isSafeInteger(err.error_subcode)?err.error_subcode:undefined;
 const msg=typeof err?.message==='string'?err.message.slice(0,500):'';
 const clean=msg.replaceAll(token,'[redacted]').replace(/EA[A-Za-z0-9_-]{20,}/g,'[redacted]').replace(/access_token\s*[=:]\s*[^\s&,;]+/gi,'access_token=[redacted]').replace(/https?:\/\/\S+/g,'[link removed]').replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,220);
 const parts=[`Meta HTTP ${status}`];if(code!==undefined)parts.push(`code ${code}`);if(subcode!==undefined)parts.push(`subcode ${subcode}`);if(clean)parts.push(clean);
 return parts.join(' · ');
}
function reply(data:unknown,status=200){return NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}})}
/** Send one consented test event to the actual CAPI /events endpoint; never mutate commerce state. */
export async function POST(req:NextRequest){
 try{
  if(process.env.NODE_ENV==='production')ownerWrite(req);
  else{const base=new URL(process.env.PUBLIC_BASE_URL||'http://127.0.0.1:3000');if(process.env.COMMERCE_DEMO_ACCESS!=='enabled'||!['127.0.0.1','localhost'].includes(base.hostname)||req.headers.get('host')!==base.host||req.headers.get('origin')!==base.origin)throw Error('Local owner access required')}
  if(Number(req.headers.get('content-length')||0)>2048)throw Error('Request too large');
  const b=await req.json() as {id?:unknown;testEventCode?:unknown;email?:unknown;confirmed?:unknown};
  const id=typeof b.id==='string'?b.id:'';
  if(!id||!(await listStorefronts()).some(s=>s.id===id))throw Error('Unknown storefront');
  if(b.confirmed!==true)throw Error('Confirm that you own the email and authorize one Meta test event');
  const testCode=typeof b.testEventCode==='string'?b.testEventCode.trim():'';
  if(!/^TEST[0-9A-Za-z_-]{2,60}$/.test(testCode))throw Error('Enter the current Meta Test Events code (TEST...)');
  const email=typeof b.email==='string'?b.email.trim().toLowerCase():'';
  if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Enter a valid email address you own');
  const settings=await getMetaSecret(id);if(!settings?.token||!settings.pixelId)throw Error('Save Pixel ID and CAPI access token first');
  const base=new URL(process.env.PUBLIC_BASE_URL||'http://127.0.0.1:3000');
  const eventId='zymerce_diagnostic_'+randomUUID();
  const payload={data:[{event_name:'ZymerceConnectionTest',event_time:Math.floor(Date.now()/1000),event_id:eventId,action_source:'website',event_source_url:new URL('/shop',base).toString(),user_data:{em:[createHash('sha256').update(email).digest('hex')],client_user_agent:(req.headers.get('user-agent')||'ZymerceAdminDiagnostic/1.0').slice(0,300)}}],test_event_code:testCode};
  let response:Response;
  try{response=await fetch(`https://graph.facebook.com/v25.0/${encodeURIComponent(settings.pixelId)}/events`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${settings.token}`},body:JSON.stringify(payload),cache:'no-store',signal:AbortSignal.timeout(8000)})}
  catch{return reply({ok:false,uncertain:true,error:'Meta request timed out or failed. Outcome uncertain; check Test Events before retrying.'},502)}
  if(!response.ok){const raw=await response.text();return reply({ok:false,error:safeMetaError(raw,settings.token,response.status)},400)}
  let result:{events_received?:unknown}={};try{result=await response.json() as typeof result}catch{return reply({ok:false,uncertain:true,error:'Meta returned an unreadable receipt. Check Test Events.'},502)}
  const accepted=result.events_received===1;
  return reply({ok:accepted,eventsReceived:typeof result.events_received==='number'?result.events_received:0,detail:accepted?'Meta accepted one diagnostic event. Check Events Manager → Test Events for processing.':'Meta did not confirm event receipt.',error:accepted?undefined:'Meta did not confirm event receipt'},accepted?200:502);
 }catch(e){return reply({ok:false,error:e instanceof Error?e.message:'CAPI diagnostic failed'},400)}
}
