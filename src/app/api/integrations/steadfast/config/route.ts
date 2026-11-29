import {NextRequest,NextResponse} from 'next/server';
import {requireOwner,ownerWrite} from '@/server/auth';
import {getSteadfastSettings,saveSteadfastSettings,steadfastStatus,clearSteadfastSettings,validBase} from '@/server/steadfast-config';
import {requestJson,IntegrationError} from '@/integrations/core';
import {parseSteadfastBalance} from '@/integrations/steadfast-balance';
export const runtime='nodejs';export const dynamic='force-dynamic';
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
const error=(e:unknown)=>reply({ok:false,error:e instanceof Error?e.message:'Configuration request failed'},(e as {status?:number})?.status||500);


/**
 * Local development:
 * Allow Steadfast configuration without owner login only when:
 * - Running in development mode
 * - COMMERCE_DEMO_ACCESS=enabled
 * - PUBLIC_BASE_URL points to a loopback address
 * - The request Host and Origin match PUBLIC_BASE_URL
 *
 * Production:
 * Owner authentication is always required.
 */
function authorizeSteadfastConfig(
  req: NextRequest,
  write: boolean
) {
  const devMode =
    process.env.NODE_ENV === 'development' &&
    process.env.COMMERCE_DEMO_ACCESS === 'enabled';

  const configured = process.env.PUBLIC_BASE_URL;

  let localAccess = false;

  if (devMode && configured) {
    try {
      const base = new URL(configured);
      const host = req.headers.get('host');
      const origin = req.headers.get('origin');
      const site = req.headers.get('sec-fetch-site');

      // Accept only actual local development addresses.
      const isLoopback = ['localhost', '127.0.0.1', '[::1]', '::1']
        .includes(base.hostname.toLowerCase());

      const expectedHost = base.host;

      // Compare against the HTTP Host, not req.nextUrl.origin.
      // Next.js may normalize 127.0.0.1 to localhost internally.
      const hostMatches = host === expectedHost;

      // An absent Origin is acceptable only for read-only requests.
      const originMatches = !write || origin === base.origin;

      const siteMatches =
        !write ||
        site === 'same-origin';

      localAccess =
        isLoopback &&
        hostMatches &&
        originMatches &&
        siteMatches;
    } catch {
      localAccess = false;
    }
  }

  if (localAccess) {
    return;
  }

  // Keep production and remote development protected.
  if (write) {
    ownerWrite(req);
  } else {
    requireOwner(req);
  }
}


export async function GET(req:NextRequest){try{authorizeSteadfastConfig(req,false);const status=await steadfastStatus();if(req.nextUrl.searchParams.get('webhook')==='1'){const c=await getSteadfastSettings();return reply({ok:true,callbackUrl:(process.env.PUBLIC_BASE_URL||req.nextUrl.origin)+'/api/webhooks/steadfast',authToken:c.webhookToken});}return reply({ok:true,...status})}catch(e){return error(e)}}
/** Validates saved provider credentials with a READ-ONLY API call. Never books a parcel. */
async function check(baseUrl:string,apiKey:string,secretKey:string){
 // Validate and canonicalize the destination before making a server-side request.
 const trustedBase=validBase(baseUrl);
 const data=await requestJson(`${trustedBase}/get_balance`,{
  headers:{'Api-Key':apiKey,'Secret-Key':secretKey,Accept:'application/json'}
 });
 // Steadfast returns {status:200,current_balance:number}, NOT {response:...}.
 // A balance of zero or a negative number is valid, and the balance itself
 // is not shared with the browser from this configuration endpoint.
 return parseSteadfastBalance(data);
}
export async function PUT(req:NextRequest){try{authorizeSteadfastConfig(req,true);if(Number(req.headers.get('content-length')||0)>4096)throw new IntegrationError('Request too large',413);
 const input=await req.json();const baseUrl=String(input.baseUrl||''),apiKey=String(input.apiKey||''),secretKey=String(input.secretKey||'');
 // Validate credentials before committing them; avoid claiming setup success on a 401.
 await check(baseUrl,apiKey,secretKey);await saveSteadfastSettings(baseUrl,apiKey,secretKey);
 return reply({ok:true,...await steadfastStatus(),verified:true});
 }catch(e){return error(e)}}
export async function POST(req:NextRequest){try{authorizeSteadfastConfig(req,true);const config=await getSteadfastSettings();const result=await check(config.baseUrl,config.apiKey,config.secretKey);return reply({ok:true,verified:true,balanceAvailable:!!result})}catch(e){return error(e)}}
export async function DELETE(req:NextRequest){try{authorizeSteadfastConfig(req,true);await clearSteadfastSettings();return reply({ok:true,configured:false})}catch(e){return error(e)}}
