import {steadfastWebhookSecret} from '@/server/steadfast-config';
import {NextRequest,NextResponse} from 'next/server';
import {createHmac,timingSafeEqual} from 'node:crypto';
import {mutateCommerce} from '@/commerce/storage';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const json=(obj:unknown,status=200)=>NextResponse.json(obj,{status,headers:{'Cache-Control':'no-store'}});
function same(a:string,b:string){const x=Buffer.from(a,'utf8'),y=Buffer.from(b,'utf8');return x.length===y.length&&timingSafeEqual(x,y);}
function poisha(value:unknown){const n=Number(value);if(!Number.isFinite(n)||n<0||Math.round(n*100)>100000000)return undefined;return Math.round(n*100);}
/** Steadfast signs the unmodified JSON bytes with its dedicated webhook token.
 * A valid signature proves source possession; it does not make data infallible.
 */
export async function POST(req:NextRequest){
 const token=await steadfastWebhookSecret();
 if(!token||token.length<16)return json({error:'Webhook not configured'},503);
 const contentLength=Number(req.headers.get('content-length')||0);
 if(contentLength>65536)return json({error:'Payload too large'},413);
 const raw=Buffer.from(await req.arrayBuffer());if(raw.length>65536)return json({error:'Payload too large'},413);
 const signature=req.headers.get('x-signature')||'';
 const expected=createHmac('sha256',token).update(raw).digest('hex');
 if(!/^[a-f0-9]{64}$/i.test(signature)||!same(expected,signature.toLowerCase()))return json({error:'Invalid signature'},401);
 const bearer=req.headers.get('authorization');
 if(bearer&&!same(bearer,`Bearer ${token}`))return json({error:'Invalid bearer token'},401);
 const key=req.headers.get('idempotency-key')||'';
 if(!/^[A-Za-z0-9._:-]{4,200}$/.test(key))return json({error:'Missing or invalid idempotency key'},400);
 let body:Record<string,unknown>;
 try{const parsed:unknown=JSON.parse(raw.toString('utf8'));if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw Error('Invalid');body=parsed as Record<string,unknown>;}catch{return json({error:'Invalid JSON'},400)}
 if(typeof body.notification_type!=='string')return json({error:'Missing event type'},400);
 try{
  const action={type:'courier.steadfastWebhook',requestId:`sf-hook:${key}`,payload:{idempotencyKey:key,notificationType:body.notification_type,invoice:body.invoice===undefined?'':String(body.invoice),consignmentId:body.consignment_id===undefined?'':String(body.consignment_id),status:body.status,updatedAt:body.updated_at,trackingMessage:body.tracking_message,codAmount:body.cod_amount===undefined?undefined:poisha(body.cod_amount),deliveryCharge:body.delivery_charge===undefined?undefined:poisha(body.delivery_charge)}};
  if(body.cod_amount!==undefined&&action.payload.codAmount===undefined)return json({error:'Invalid COD'},422);
  if(body.delivery_charge!==undefined&&action.payload.deliveryCharge===undefined)return json({error:'Invalid charge'},422);
  const result=await mutateCommerce(action);
  return json({ok:true,received:result.result});
 }catch(e){
  const message=e instanceof Error?e.message:'Webhook processing failure';
  // A parcel webhook can race with booking persistence. Allow provider retry.
  if(message.includes('Unknown consignment')||message.includes('storage')||message.includes('lock'))return json({error:'Temporary reconciliation issue'},503);
  return json({error:message},422);
 }
}
