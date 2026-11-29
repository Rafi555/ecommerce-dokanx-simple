import {requireOwner,ownerWrite} from '@/server/auth';
import {NextRequest,NextResponse} from 'next/server';
import {getCommerce,mutateCommerce} from '@/commerce/storage';
import {CommerceError} from '@/commerce/engine';
export const runtime='nodejs';export const dynamic='force-dynamic';
/** Milestone 2 JSON development adapter. Never expose unauthenticated mutation API on public deployment. */
function guard(req:NextRequest,write=false){if(process.env.NODE_ENV==='production'){if(write)ownerWrite(req);else requireOwner(req);return;}if(process.env.COMMERCE_DEMO_ACCESS!=='enabled')throw new CommerceError('Demo commerce API disabled. Set COMMERCE_DEMO_ACCESS=enabled for local development only.',403);const origin=req.headers.get('origin');if(origin&&new URL(origin).host!==req.headers.get('host'))throw new CommerceError('Cross-origin request rejected',403)}
export async function GET(req:NextRequest){try{guard(req);return NextResponse.json({ok:true,db:{...(await getCommerce()),metaOutbox:undefined}},{headers:{'Cache-Control':'no-store'}})}catch(err){return error(err)}}
export async function POST(req:NextRequest){try{guard(req,true);const length=Number(req.headers.get('content-length')||0);if(length>100000)throw new CommerceError('Request body too large',413);const action=await req.json();
 // Never accept the operator identity supplied by a browser for audit-sensitive cash movements.
 if(action?.type==='finance.cashAdjustment'){
  action.payload={...(action.payload&&typeof action.payload==='object'?action.payload:{}),operator:process.env.NODE_ENV==='production'?'owner':'local-demo'};
 }
 const result=await mutateCommerce(action);return NextResponse.json({ok:true,...result,db:{...result.db,metaOutbox:undefined}},{headers:{'Cache-Control':'no-store'}})}catch(err){return error(err)}}
function error(err:unknown){const status=err instanceof CommerceError?err.status:(typeof err==='object'&&err&&'status' in err?Number((err as {status:number}).status):500);return NextResponse.json({ok:false,error:status<500&&err instanceof Error?err.message:'Unexpected storage failure'},{status})}
