import {ownerWrite,requireOwner} from '@/server/auth';
import {readDocument,writeDocument} from '@/server/document-store';
import {NextRequest,NextResponse} from 'next/server';
import {readFile,mkdir,open,rename} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
import {defaultAppearance,type StoreAppearance} from '@/storefront/themes';
export const runtime='nodejs';export const dynamic='force-dynamic';
const filename=()=>path.resolve(process.cwd(),process.env.DATA_DIRECTORY||'./data','storefront-draft.json');
const allowed=()=>process.env.NODE_ENV!=='production'&&process.env.COMMERCE_DEMO_ACCESS==='enabled';
/** Draft settings are private authoring state, never served to storefront visitors. */
export async function GET(req:NextRequest){if(process.env.NODE_ENV==='production'){try{requireOwner(req)}catch{return NextResponse.json({ok:false},{status:401})}}else if(!allowed())return NextResponse.json({ok:false,error:'Draft editor disabled'}, {status:403});try{return NextResponse.json({ok:true,appearance:{...defaultAppearance,...(await readDocument<StoreAppearance>('storefront-draft.json','draft')||{})}})}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return NextResponse.json({ok:true,appearance:null});return NextResponse.json({ok:false,error:'Cannot load draft'},{status:500})}}
export async function POST(req:NextRequest){if(process.env.NODE_ENV==='production'){try{ownerWrite(req)}catch{return NextResponse.json({ok:false},{status:403})}}else if(!allowed())return NextResponse.json({ok:false,error:'Draft editor disabled'}, {status:403});try{const raw=await req.json() as StoreAppearance;const serialized=JSON.stringify(raw);if(serialized.length>20000)throw Error('Draft too large');await writeDocument('storefront-draft.json','draft',raw);return NextResponse.json({ok:true})}catch(e){return NextResponse.json({ok:false,error:e instanceof Error?e.message:'Invalid draft'},{status:400})}}
