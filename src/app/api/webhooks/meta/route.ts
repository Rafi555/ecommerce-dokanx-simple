import {NextRequest,NextResponse} from 'next/server';
import {metaSignature} from '@/integrations/core';
import {extractMetaMessages} from '@/integrations/meta-webhooks';
import {mutateCommerce} from '@/commerce/storage';
export const runtime='nodejs';export const dynamic='force-dynamic';
/** Handshake may be public; ingestion additionally requires valid HMAC and enabled integration. */
export async function GET(req:NextRequest){const url=req.nextUrl.searchParams;const token=process.env.META_WEBHOOK_VERIFY_TOKEN;const matches=token&&url.get('hub.mode')==='subscribe'&&url.get('hub.verify_token')===token;return matches?new Response(url.get('hub.challenge')||'',{status:200}):new Response('Verification denied',{status:403});}
export async function POST(req:NextRequest){
 const secret=process.env.META_APP_SECRET;if(!secret)return NextResponse.json({error:'Not configured'},{status:503});
 const raw=await req.text();if(raw.length>1_000_000)return NextResponse.json({error:'Too large'},{status:413});
 if(!metaSignature(raw,req.headers.get('x-hub-signature-256'),secret))return NextResponse.json({error:'Invalid signature'},{status:403});
 if(process.env.META_WEBHOOK_INGEST_ENABLED!=='true')return NextResponse.json({error:'Ingestion disabled'},{status:503});
 try{
  const messages=extractMetaMessages(JSON.parse(raw));let processed=0;
  for(const m of messages){const r=await mutateCommerce({type:'inbox.ingest',payload:m,requestId:`meta:${m.channel}:${m.accountId}:${m.externalId}`});if(!(r.result as {duplicate?:boolean})?.duplicate)processed++}
  return NextResponse.json({ok:true,processed});
 }catch{
  // Do not acknowledge failed persistence: Meta may retry the signed event safely.
  return NextResponse.json({error:'Webhook storage failure'},{status:503});
 }
}
