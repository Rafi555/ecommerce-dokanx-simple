import {NextRequest,NextResponse} from 'next/server';
import {ownerWrite,requireOwner} from '@/server/auth';
import {listStorefronts} from '@/server/storefront-registry';
import {getMetaPublic,putMetaSettings} from '@/server/storefront-tracking';
export const runtime='nodejs';export const dynamic='force-dynamic';
function allow(req:NextRequest,write=false){if(process.env.NODE_ENV==='production'){if(write)ownerWrite(req);else requireOwner(req);return}if(process.env.COMMERCE_DEMO_ACCESS!=='enabled')throw Error('Demo disabled');const base=new URL(process.env.PUBLIC_BASE_URL||'http://127.0.0.1:3000');if(!['127.0.0.1','localhost'].includes(base.hostname)||req.headers.get('host')!==base.host||(write&&req.headers.get('origin')!==base.origin))throw Error('Local owner access required')}
const reply=(obj:unknown,status=200)=>NextResponse.json(obj,{status,headers:{'Cache-Control':'no-store'}});
export async function GET(req:NextRequest){try{allow(req);const id=req.nextUrl.searchParams.get('id')||'';if(!(await listStorefronts()).some(s=>s.id===id))throw Error('Unknown storefront');return reply({ok:true,settings:await getMetaPublic(id)})}catch{return reply({ok:false,error:'Access denied or storefront missing'},403)}}
export async function PUT(req:NextRequest){try{allow(req,true);if(Number(req.headers.get('content-length')||0)>4096)throw Error('Request too large');const b=await req.json() as {id?:string;settings?:Record<string,unknown>};if(!b.id||!(await listStorefronts()).some(s=>s.id===b.id))throw Error('Unknown storefront');if(!b.settings||typeof b.settings!=='object')throw Error('Settings required');return reply({ok:true,settings:await putMetaSettings(b.id,b.settings)})}catch(e){return reply({ok:false,error:e instanceof Error?e.message:'Save failed'},400)}}
