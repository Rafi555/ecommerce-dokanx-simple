import {NextRequest,NextResponse} from 'next/server';
import {ownerWrite} from '@/server/auth';
import {getMetaSecret} from '@/server/storefront-tracking';
import {listStorefronts} from '@/server/storefront-registry';
export const runtime='nodejs';export const dynamic='force-dynamic';
/** Read-only Graph API credentials check. Never creates a conversion event. */
export async function POST(req:NextRequest){
 try{
  if(process.env.NODE_ENV==='production')ownerWrite(req);
  else{const base=new URL(process.env.PUBLIC_BASE_URL||'http://127.0.0.1:3000');if(process.env.COMMERCE_DEMO_ACCESS!=='enabled'||!['127.0.0.1','localhost'].includes(base.hostname)||req.headers.get('host')!==base.host||req.headers.get('origin')!==base.origin)throw Error('Local owner access required')}
  const b=await req.json() as {id?:string};if(!b.id||!(await listStorefronts()).some(s=>s.id===b.id))throw Error('Unknown storefront');
  const settings=await getMetaSecret(b.id);if(!settings?.token||!settings.pixelId)throw Error('Save Pixel ID and CAPI access token first');
  const r=await fetch(`https://graph.facebook.com/v25.0/${encodeURIComponent(settings.pixelId)}?fields=id`,{headers:{Authorization:`Bearer ${settings.token}`},cache:'no-store',signal:AbortSignal.timeout(5000)});
  if(!r.ok)return NextResponse.json({ok:false,error:`Meta returned HTTP ${r.status}. Check dataset permission and token.`},{status:400});
  const data=await r.json() as {id?:string};if(String(data.id)!==settings.pixelId)throw Error('Meta dataset ID mismatch');
  return NextResponse.json({ok:true,verified:true,detail:'Read-only Pixel ID lookup passed. Purchase CAPI delivery is not yet verified.'});
 }catch(e){return NextResponse.json({ok:false,error:e instanceof Error?e.message:'Connection check failed'},{status:400})}
}
