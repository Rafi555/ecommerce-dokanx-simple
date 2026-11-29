import {NextRequest,NextResponse} from 'next/server';
import {createHash} from 'node:crypto';
import {getMetaPublic} from '@/server/storefront-tracking';
import {sendMetaPurchase} from '@/server/meta-capi';
import {mutateCommerce,getCommerce} from '@/commerce/storage';
import {quoteOrder,deliveryCharge} from '@/server/checkout-quote';
import {limitCheckout} from '@/server/checkout-limit';
import {verifiedMetaClientIp} from '@/server/meta-client-ip';
import {validMetaFbp,validMetaFbc} from '@/storefront/meta-attribution';
export const runtime='nodejs';
/** Public checkout: server calculates all amounts; user-supplied prices are discarded. */
export async function POST(req:NextRequest){
 if(process.env.NODE_ENV!=='production'&&process.env.COMMERCE_DEMO_ACCESS!=='enabled')return NextResponse.json({ok:false,error:'Demo checkout disabled'},{status:403});
 if(Number(req.headers.get('content-length')||0)>16000)return NextResponse.json({ok:false,error:'Request too large'},{status:413});
 try{const b=await req.json();const phone=String(b.phone||'').replace(/[^0-9+]/g,'');const name=String(b.name||'').trim();const division=String(b.division||'').trim(),district=String(b.district||'').trim();const address=String(b.address||'').trim();
 if(!/^01[3-9]\d{8}$/.test(phone)||name.length<2||name.length>120||address.length<8||address.length>350||!district||!division)throw Error('Valid name, Bangladesh phone and delivery address required');
 const items: {id:string;quantity:number}[] = Array.isArray(b.items)?b.items.map((x:{id:string;quantity:number})=>({id:String(x.id),quantity:Number(x.quantity)})):[];
 const requestId=String(b.requestId||'');if(!/^[a-zA-Z0-9-]{16,80}$/.test(requestId))throw Error('Invalid request reference');const expectedTotal=Number(b.quotedTotal);if(!Number.isSafeInteger(expectedTotal)||expectedTotal<=0)throw Error('Please review the final checkout total');
 const meta=await getMetaPublic('default');const consent=b.trackingConsent===true;const eventId='zymerce_purchase_'+createHash('sha256').update(requestId).digest('hex').slice(0,32);const phoneHash=createHash('sha256').update('880'+phone.slice(1)).digest('hex');
 const fbp=consent&&validMetaFbp(b.fbp)?b.fbp:'';const fbc=consent&&validMetaFbc(b.fbc)?b.fbc:'';
 const clientIp=consent?verifiedMetaClientIp(req.headers,process.env.META_TRUST_PROXY_IP==='true'):'';
 const data={items,couponCode:String(b.couponCode||''),division,district};const quoted=quoteOrder(await getCommerce(),data);
 await limitCheckout(phone);
 const result=await mutateCommerce({type:'order.create',requestId,payload:{name,phone,address:`${address}, ${district}, ${division}`,lines:items.map(x=>({itemId:x.id,quantity:x.quantity})),shipping:deliveryCharge(division),expectedTotal,couponCode:data.couponCode,source:'Storefront',channel:'storefront',metaConsent:consent&&meta.capiEnabled,metaPixelId:meta.pixelId,metaEventId:eventId,metaPhoneHash:phoneHash,metaUserAgent:String(req.headers.get('user-agent')||'').slice(0,500),metaSourceUrl:(process.env.PUBLIC_BASE_URL||'http://127.0.0.1:3000')+'/shop/checkout',metaFbp:fbp,metaFbc:fbc,metaClientIp:clientIp,note:String(b.note||'').slice(0,300)}});
 const order=result.result as {id:string;total:number;shipping:number;discount:number};
 // Persisted event is part of the order transaction. API failures must never undo the order.
 if(consent&&meta.capiEnabled){try{await sendMetaPurchase(eventId)}catch{}}
 return NextResponse.json({ok:true,orderId:order.id,total:order.total,shipping:order.shipping,discount:order.discount,eventId:consent&&meta.browserEnabled?eventId:null},{headers:{'Cache-Control':'no-store'}});
 }catch(e){const status=typeof e==='object'&&e&&'status' in e?Number((e as {status:number}).status):400;return NextResponse.json({ok:false,error:e instanceof Error?e.message:'Checkout failed'},{status})}}
