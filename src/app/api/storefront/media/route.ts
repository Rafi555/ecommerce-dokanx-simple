import {ownerWrite} from '@/server/auth';
import {NextRequest,NextResponse} from 'next/server';
import {writeFile,mkdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
export const runtime='nodejs';
const MAX_SIZE=4*1024*1024;
/** Local demo uploader. No unauthenticated production uploads. M7 replaces it with authenticated media storage. */
export async function POST(req:NextRequest){
 if(process.env.NODE_ENV==='production'){try{ownerWrite(req)}catch{return NextResponse.json({ok:false,error:'Owner authorization required'},{status:403})}if(!process.env.MEDIA_DIRECTORY)return NextResponse.json({ok:false,error:'MEDIA_DIRECTORY required'},{status:503})}else if(process.env.COMMERCE_DEMO_ACCESS!=='enabled')return NextResponse.json({ok:false,error:'Demo disabled'},{status:403});
 try{
  const form=await req.formData();const image=form.get('file');
  if(!(image instanceof File))throw Error('Choose an image');
  if(image.size===0||image.size>MAX_SIZE)throw Error('Image must be under 4 MB');
  const bytes=new Uint8Array(await image.arrayBuffer());
  const jpeg=bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff;
  const png=bytes.length>8&&[137,80,78,71,13,10,26,10].every((x,i)=>bytes[i]===x);
  const webp=bytes.length>12&&String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP';
  const ext=jpeg?'jpg':png?'png':webp?'webp':null;
  if(!ext)throw Error('Only JPEG, PNG and WebP are supported');
  const dirname=process.env.NODE_ENV==='production'?path.resolve(process.env.MEDIA_DIRECTORY!):path.join(process.cwd(),'public','uploads','storefront');
  await mkdir(dirname,{recursive:true});const basename=`${randomUUID()}.${ext}`;
  await writeFile(path.join(dirname,basename),bytes,{flag:'wx',mode:0o600});
  return NextResponse.json({ok:true,url:process.env.NODE_ENV==='production'?`/api/storefront/media/${basename}`:`/uploads/storefront/${basename}`});
 }catch(e){return NextResponse.json({ok:false,error:e instanceof Error?e.message:'Invalid image'},{status:400})}
}
