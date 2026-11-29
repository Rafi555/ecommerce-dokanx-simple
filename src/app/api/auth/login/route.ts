import {NextRequest,NextResponse} from 'next/server';
import {verifyCredentials,createSession,setOwnerCookie,sameOrigin} from '@/server/auth';
export const runtime='nodejs';
// Reverse proxy MUST rate-limit /api/auth/login. Never log submitted credentials.
export async function POST(req:NextRequest){try{sameOrigin(req);if(Number(req.headers.get('content-length')||0)>4096)throw Error('Request too large');
 const body=await req.json();const valid=verifyCredentials(String(body.email||''),String(body.password||''));if(!valid)return NextResponse.json({ok:false,error:'Invalid credentials'},{status:401});
 const response=NextResponse.json({ok:true},{headers:{'Cache-Control':'no-store'}});response.cookies.set(setOwnerCookie(createSession()));return response;
}catch{return NextResponse.json({ok:false,error:'Login failed'},{status:403})}}
