import {NextRequest,NextResponse} from 'next/server';
import {ownerCookieName,sameOrigin} from '@/server/auth';
export async function POST(req:NextRequest){try{sameOrigin(req)}catch{return NextResponse.json({ok:false},{status:403})}
 const r=NextResponse.json({ok:true});r.cookies.set({name:ownerCookieName(),value:'',maxAge:0,path:'/',httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict'});return r}
