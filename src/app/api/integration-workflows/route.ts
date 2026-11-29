import {getSteadfastSettings} from '@/server/steadfast-config';
import {requireOwner,ownerWrite} from '@/server/auth';
import {NextRequest,NextResponse} from 'next/server';
import {getCommerce,mutateCommerce} from '@/commerce/storage';
import {sendSms} from '@/integrations/sms';
import {bookPathao,bookSteadfast,bookRedx,courierTracking,validateShipment,requestSteadfastReturn,steadfastReturnStatus} from '@/integrations/courier';
import {lookupSteadfastInvoice} from '@/integrations/steadfast-lookup';
import {startPayment,initiateRefund} from '@/integrations/sslcommerz';
import {replyToConversation,sendCapiPurchase} from '@/integrations/meta';
import {IntegrationError} from '@/integrations/core';
export const runtime='nodejs';export const dynamic='force-dynamic';
/** M4 local-only workflow harness. Not a production admin API.
 * M5 must replace this guard with authentication, CSRF protection and RBAC.
 */
function guard(req:NextRequest,write=false){
 if(process.env.NODE_ENV==='production'){if(write)ownerWrite(req);else requireOwner(req);return;}
 if(process.env.COMMERCE_DEMO_ACCESS!=='enabled')throw new IntegrationError('Only local development permitted',403);
 const host=req.headers.get('host')||'';if(!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host))throw new IntegrationError('Localhost required',403);
 const origin=req.headers.get('origin');if(origin&&new URL(origin).host!==host)throw new IntegrationError('Origin mismatch',403);
}
const error=(e:unknown)=>NextResponse.json({ok:false,error:e instanceof Error?e.message:'Operation failed'},{status:e instanceof IntegrationError?e.status:400});
export async function GET(req:NextRequest){try{guard(req);const db=await getCommerce();return NextResponse.json({ok:true,data:db.integrations||{}},{headers:{'Cache-Control':'no-store'}})}catch(e){return error(e)}}
export async function POST(req:NextRequest){
 try{
  guard(req,true);if(Number(req.headers.get('content-length')||0)>20000)throw new IntegrationError('Body too large',413);
  const input=await req.json(),action=String(input.action||''),data=input.data||{};
  // Pure domain operations go through existing atomic command layer.
  if(['inbox.assign','inbox.close','inbox.createOrder','sms.campaignCreate','sms.campaignStatus','sms.plan','sms.optout','inbox.linkOrder'].includes(action)){
   const r=await mutateCommerce({type:action,payload:data,requestId:String(input.requestId||'')||undefined});return NextResponse.json({ok:true,result:r.result,data:r.db.integrations});
  }
  if(action==='inbox.reply'){
   if(process.env.INTEGRATIONS_MODE!=='sandbox'||process.env.INTEGRATIONS_TEST_ACCESS!=='enabled')throw new IntegrationError('Real message sending disabled',403);
   const db=await getCommerce(),c=db.integrations?.conversations.find(x=>x.id===String(data.conversationId));if(!c)throw new IntegrationError('Conversation not found',404);
   const latest=db.integrations?.messages.filter(m=>m.conversationId===c.id&&m.direction==='in').at(-1);
   if(!latest||Date.now()-Date.parse(latest.at)>24*60*60*1000)throw new IntegrationError('Standard reply window expired; approved template or tag required',409);
   const content=String(data.message||'').trim();const response=await replyToConversation({channel:c.channel,accountId:c.accountId,contactId:c.contactId,text:content});
   const record=await mutateCommerce({type:'inbox.outbound',payload:{conversationId:c.id,message:content,externalId:response.externalId},requestId:`meta-out:${response.externalId}`});
   return NextResponse.json({ok:true,result:record.result});
  }
  if(action==='sms.sendDue'){
   if(process.env.INTEGRATIONS_MODE!=='sandbox'||process.env.INTEGRATIONS_TEST_ACCESS!=='enabled')throw new IntegrationError('Real SMS dispatch explicitly disabled',403);
   const db=await getCommerce();const due=db.integrations?.smsDeliveries.filter(x=>x.status==='queued'&&Date.parse(x.dueAt)<=Date.now()).slice(0,20)||[];
   const results=[];for(const d of due){
    const claim=await mutateCommerce({type:'sms.claim',payload:{id:d.id},requestId:`claim:${d.id}`});
    const state=claim.result as {status:string};if(state.status!=='sending')continue;
    const campaign=claim.db.integrations?.campaigns.find(c=>c.id===d.campaignId);if(!campaign)continue;
    try{const sent=await sendSms(d.phone,campaign.message);
     const outcome=await mutateCommerce({type:'sms.outcome',payload:{id:d.id,status:sent.accepted?'accepted':'failed',providerId:sent.providerId,providerStatus:sent.providerStatus,error:sent.accepted?'':`Gateway status ${sent.providerStatus}`},requestId:`outcome:${d.id}`});results.push(outcome.result);
    }catch(e){await mutateCommerce({type:'sms.outcome',payload:{id:d.id,status:'uncertain',error:e instanceof Error?e.message:'Unknown failure'},requestId:`outcome:${d.id}`});results.push({id:d.id,status:'uncertain'});}
   }return NextResponse.json({ok:true,processed:results.length,results});
  }
  if(action==='meta.sendPurchase'){
   if(process.env.INTEGRATIONS_MODE!=='sandbox'||process.env.INTEGRATIONS_TEST_ACCESS!=='enabled')throw new IntegrationError('Meta event dispatch disabled',403);
   const db=await getCommerce(),o=db.orders.find(x=>x.id===String(data.orderId));if(!o)throw new IntegrationError('Order not found',404);
   if(!['storefront','landing'].includes(o.channel))throw new IntegrationError('Website purchase only; do not invent website conversion for POS/inbox',409);
   const queued=await mutateCommerce({type:'meta.conversionQueue',payload:{orderId:o.id},requestId:`capi:${o.id}`});
   const record=queued.result as {id:string;status:string};if(record.status==='sent')return NextResponse.json({ok:true,duplicate:true});
   if(record.status==='uncertain'||record.status==='sending')throw new IntegrationError('Delivery uncertain; reconcile before retry',409);
   await mutateCommerce({type:'meta.conversionStatus',payload:{id:record.id,status:'sending'},requestId:`capi-sending:${record.id}`});
   try{const sourceUrl=process.env.META_STOREFRONT_URL||'';const response=await sendCapiPurchase({orderId:o.id,value:o.total/100,eventTime:Math.floor(Date.parse(o.createdAt)/1000),sourceUrl,phone:o.phone});
    await mutateCommerce({type:'meta.conversionStatus',payload:{id:record.id,status:'sent'},requestId:`capi-sent:${record.id}`});return NextResponse.json({ok:true,eventId:response.eventId});
   }catch(e){await mutateCommerce({type:'meta.conversionStatus',payload:{id:record.id,status:'uncertain',error:e instanceof Error?e.message:'Unknown'},requestId:`capi-uncertain:${record.id}`});throw e}
  }
  if(action==='courier.requestReturn'){
   const db=await getCommerce(),o=db.orders.find(x=>x.id===String(data.orderId));
   if(!o)throw new IntegrationError('Order not found',404);
   // Explicit operator action: a return request may stop a real delivery.
   if(data.confirmRealReturn!==true)throw new IntegrationError('Confirm real Steadfast return request',412);
   const existing=db.integrations?.courierReturns?.find(x=>x.orderId===o.id);
   if(existing)return NextResponse.json({ok:true,returnRequest:existing,duplicate:true});
   const reason=String(data.reason||'').trim();
   const claim=await mutateCommerce({type:'courier.returnBegin',payload:{orderId:o.id,reason}});
   const request=claim.result as {id:string;status:string;alreadyExists?:boolean};
   if(request.alreadyExists||request.status!=='submitting')return NextResponse.json({ok:true,returnRequest:request,duplicate:true});
   try{
    const provider=await requestSteadfastReturn(o.id,reason);
    const confirmed=await mutateCommerce({type:'courier.returnOutcome',payload:{id:request.id,status:'pending',providerRequestId:provider.id,providerStatus:provider.status},requestId:`steadfast-return-confirm:${request.id}`});
    return NextResponse.json({ok:true,returnRequest:confirmed.result});
   }catch(e){
    // A request may have been accepted before the connection failed. Keep the lock.
    await mutateCommerce({type:'courier.returnOutcome',payload:{id:request.id,status:'uncertain',error:e instanceof Error?e.message:'Unknown Steadfast response'},requestId:`steadfast-return-uncertain:${request.id}`});
    throw new IntegrationError('Cancellation request outcome uncertain. Check Steadfast portal; do not submit again.',409);
   }
  }
  if(action==='courier.returnFinalize'){
   if(data.physicallyReceived!==true)throw new IntegrationError('Physical parcel receipt confirmation required',412);
   const saved=await mutateCommerce({type:'courier.returnFinalize',payload:{id:data.id,physicallyReceived:true,restock:data.restock===true},requestId:`courier-return-finalize:${String(data.id)}`});
   return NextResponse.json({ok:true,result:saved.result});
  }
  if(action==='courier.returnRefresh'){
   const db=await getCommerce();
   const r=db.integrations?.courierReturns?.find(x=>x.id===String(data.id));
   if(!r?.providerRequestId)throw new IntegrationError('No confirmed Steadfast return request ID available',409);
   const current=await steadfastReturnStatus(r.providerRequestId);
   const saved=await mutateCommerce({type:'courier.returnStatus',payload:{id:r.id,status:current.status},requestId:`steadfast-return-status:${r.id}:${current.status}`});
   return NextResponse.json({ok:true,returnRequest:saved.result});
  }
  if(action==='courier.book'){
   if(String(data.provider)!=='steadfast'&&process.env.INTEGRATIONS_MODE!=='sandbox')throw new IntegrationError('Other courier API calls disabled',403);
   const db=await getCommerce(),o=db.orders.find(x=>x.id===String(data.orderId));
   if(!o||o.status!=='packing')throw new IntegrationError('Packing order required for consignment',409);
   const existing=db.integrations?.parcels.find(x=>x.orderId===o.id);
   if(existing)return NextResponse.json({ok:true,parcel:existing,duplicate:true});
   const provider=String(data.provider);
   if(!['steadfast','pathao','redx'].includes(provider))throw new IntegrationError('Provider API contract not enabled',501);
   // Reject missing credentials and incomplete provider location BEFORE acquiring the lock.
   if(provider==='steadfast')await getSteadfastSettings();
   if(provider==='pathao'&&(!data.place?.storeId||!data.place?.city||!data.place?.zone))throw new IntegrationError('Pathao location mapping required',412);
   if(provider==='redx'&&(!data.place?.areaId||!data.place?.areaName))throw new IntegrationError('REDX area mapping required',412);
   validateShipment({invoice:o.id,name:o.name,phone:o.phone,address:o.address,cod:o.cod/100,note:o.note});
   // Atomic booking claim happens BEFORE the external HTTP request. A timeout is
   // ambiguous; never auto-retry it because the provider may already have booked.
   const claim=await mutateCommerce({type:'courier.bookingBegin',payload:{orderId:o.id,provider}});
   const attempt=claim.result as {orderId:string};
   const shipment={invoice:o.id,name:o.name,phone:o.phone,address:o.address,cod:o.cod/100,note:o.note};
   try{
    const result=provider==='steadfast'?await bookSteadfast(shipment):provider==='pathao'?await bookPathao(shipment,data.place):await bookRedx(shipment,data.place);
    // Steadfast: consignment, stock movement and dispatch are ONE atomic write.
    let booking;
    if(provider==='steadfast'){
     booking=await mutateCommerce({type:'courier.confirmBooking',payload:{orderId:o.id,externalId:result.externalId,tracking:result.tracking},requestId:`sf-confirm:${o.id}`});
    }else{
     booking=await mutateCommerce({type:'courier.booked',payload:{orderId:o.id,provider,externalId:result.externalId,tracking:result.tracking},requestId:`booking:${o.id}:${provider}`});
     await mutateCommerce({type:'courier.bookingOutcome',payload:{orderId:attempt.orderId,state:'confirmed'}});
     await mutateCommerce({type:'order.status',payload:{id:o.id,status:'courier',courier:provider},requestId:`dispatch:${o.id}`});
    }
    return NextResponse.json({ok:true,parcel:booking.result});
   }catch(err){
    // Unknown result remains locked until a human checks provider invoice/reference.
    // A network failure can occur AFTER successful persistence. Never undo a confirmed booking.
    const latest=await getCommerce();const confirmed=latest.integrations?.parcels.find(x=>x.orderId===o.id);
    if(confirmed)return NextResponse.json({ok:true,parcel:confirmed,reconciled:true});
    await mutateCommerce({type:'courier.bookingOutcome',payload:{orderId:attempt.orderId,state:'uncertain',error:err instanceof Error?err.message:'Unknown gateway outcome'}});
    throw new IntegrationError('Booking outcome uncertain. Check the courier dashboard by invoice before attempting another booking.',409);
   }
  }
  if(action==='courier.steadfastCheck'){
   const db=await getCommerce(),o=db.orders.find(x=>x.id===String(data.orderId));
   if(!o)throw new IntegrationError('Order not found',404);
   const raw=await lookupSteadfastInvoice(o.id);
   // Read-only check. Only an identified consignment may be reconciled; absence
   // or a 404 is NOT proof that the original booking failed.
   return NextResponse.json({ok:true,invoice:o.id,provider:'steadfast',raw});
  }
  if(action==='courier.refresh'){
   if(process.env.INTEGRATIONS_MODE!=='sandbox')throw new IntegrationError('Courier tracking disabled',403);
   const db=await getCommerce(),parcel=db.integrations?.parcels.find(x=>x.id===String(data.id));if(!parcel)throw new IntegrationError('Parcel not found',404);
   if(parcel.provider==='carrybee')throw new IntegrationError('CarryBee account contract required',501);
   const raw=await courierTracking(parcel.provider,parcel.tracking||parcel.externalId);
   // Status mapping is provider-specific; preserve raw result for human review only.
   return NextResponse.json({ok:true,provider:parcel.provider,tracking:parcel.tracking,raw});
  }
  if(action==='payment.refund'){
   if(process.env.INTEGRATIONS_MODE!=='sandbox'||process.env.INTEGRATIONS_TEST_ACCESS!=='enabled')throw new IntegrationError('Refund test disabled',403);
   const db=await getCommerce(),ret=db.returns.find(x=>x.id===String(data.returnId));
   if(!ret)throw new IntegrationError('Return not found',404);
   const pay=db.integrations?.payments.find(x=>x.id===String(data.paymentId)&&x.orderId===ret.orderId&&x.status==='paid');
   if(!pay?.bankTranId)throw new IntegrationError('Verified bank transaction required',409);
   const existing=db.integrations?.refundRequests.find(x=>x.returnId===ret.id);if(existing)return NextResponse.json({ok:true,refund:existing,duplicate:true});
   const amount=Number(data.amount);if(!Number.isSafeInteger(amount)||amount<=0||amount>ret.refund)throw new IntegrationError('Refund amount invalid');
   const result=await initiateRefund({bankTranId:pay.bankTranId,amount:amount/100,reason:String(data.reason||'Customer refund'),reference:ret.id});
   const stored=await mutateCommerce({type:'payment.refundRequested',payload:{returnId:ret.id,paymentId:pay.id,amount,providerRefundId:result.refundId},requestId:`refund:${ret.id}`});
   return NextResponse.json({ok:true,refund:stored.result});
  }
  if(action==='payment.start'){
   if(process.env.INTEGRATIONS_MODE!=='sandbox')throw new IntegrationError('Payment integration disabled',403);
   const db=await getCommerce(),o=db.orders.find(x=>x.id===String(data.orderId));if(!o)throw new IntegrationError('Order not found',404);
   const amount=Number(data.amount);if(!Number.isSafeInteger(amount))throw new IntegrationError('Invalid poisha amount');
   const pending=await mutateCommerce({type:'payment.pending',payload:{orderId:o.id,amount},requestId:`pending:${o.id}:${amount}`});
   const attempt=pending.result as {id:string;amount:number};const payment=await startPayment({tranId:attempt.id,amount:attempt.amount/100,customer:{name:o.name,email:String(data.email||'billing@example.invalid'),phone:o.phone,address:o.address,city:String(data.city||'Dhaka')},baseUrl:process.env.PUBLIC_BASE_URL||'http://localhost:3000'});
   return NextResponse.json({ok:true,payment});
  }
  throw new IntegrationError('Unknown workflow',404);
 }catch(e){return error(e)}
}
