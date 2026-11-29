import {NextRequest,NextResponse} from 'next/server';
import {readFile,mkdir,open,rename} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
import {defaultAppearance,type StoreAppearance} from '@/storefront/themes';
export const runtime='nodejs';export const dynamic='force-dynamic';
const filename=()=>path.resolve(process.cwd(),process.env.DATA_DIRECTORY||'./data','storefront-draft.json');
const allowed=()=>process.env.NODE_ENV!=='production'&&process.env.COMMERCE_DEMO_ACCESS==='enabled';
/** Draft settings are private authoring state, never served to storefront visitors. */
export async function GET(){if(!allowed())return NextResponse.json({ok:false,error:'Draft editor disabled'}, {status:403});try{return NextResponse.json({ok:true,appearance:{...defaultAppearance,...JSON.parse(await readFile(filename(),'utf8'))}})}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return NextResponse.json({ok:true,appearance:null});return NextResponse.json({ok:false,error:'Cannot load draft'},{status:500})}}
export async function POST(req:NextRequest){if(!allowed())return NextResponse.json({ok:false,error:'Draft editor disabled'}, {status:403});try{const raw=await req.json() as StoreAppearance;const serialized=JSON.stringify(raw);if(serialized.length>20000)throw Error('Draft too large');await mkdir(path.dirname(filename()),{recursive:true});const tmp=filename()+'.'+randomUUID()+'.tmp';const handle=await open(tmp,'wx',0o600);try{await handle.writeFile(serialized);await handle.sync()}finally{await handle.close()}await rename(tmp,filename());return NextResponse.json({ok:true})}catch(e){return NextResponse.json({ok:false,error:e instanceof Error?e.message:'Invalid draft'},{status:400})}}
