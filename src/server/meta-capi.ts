import 'server-only';
import {getCommerce,mutateCommerce} from '@/commerce/storage';
import {getMetaSecret} from './storefront-tracking';
/** Claims one persisted event before sending. Retries reuse the same Meta event_id. */
export async function sendMetaPurchase(eventId:string){
 const pending=(await getCommerce()).metaOutbox?.find(e=>e.id===eventId);
 if(!pending||!['pending','failed'].includes(pending.status))return {status:'skipped'};
 const config=await getMetaSecret(pending.storefrontId);
 if(!config?.capiEnabled||!config.token||config.pixelId!==pending.pixelId)return {status:'not_configured'};
 let event:typeof pending;
 try{const claim=await mutateCommerce({type:'tracking.claim',payload:{id:eventId},requestId:`meta-claim-${eventId}-${pending.attempts}`});event=claim.result as typeof pending}catch{return {status:'already_claimed'}}
 let status:'sent'|'failed'|'uncertain'='uncertain',error='';
 try{
  const user_data:Record<string,unknown>={ph:[event.phoneHash],client_user_agent:event.clientUserAgent};if(event.fbp)user_data.fbp=event.fbp;if(event.fbc)user_data.fbc=event.fbc;if(event.clientIp)user_data.client_ip_address=event.clientIp;
  const result=await fetch(`https://graph.facebook.com/v25.0/${encodeURIComponent(event.pixelId)}/events`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${config.token}`},body:JSON.stringify({data:[{event_name:'Purchase',event_time:Math.floor(new Date(event.createdAt).getTime()/1000),event_id:event.id,action_source:'website',event_source_url:event.eventSourceUrl,user_data,custom_data:{currency:'BDT',value:event.amount/100,order_id:event.orderId}}]}),signal:AbortSignal.timeout(4000),cache:'no-store'});
  if(result.ok){const receipt=await result.json().catch(()=>null) as {events_received?:number}|null;if(receipt?.events_received===1)status='sent';else{status='uncertain';error='Meta receipt did not confirm one event'}}else{status=result.status>=500?'uncertain':'failed';error=`Meta HTTP ${result.status}`}
 }catch{status='uncertain';error='Meta network timeout or connection error'}
 try{await mutateCommerce({type:'tracking.finish',payload:{id:event.id,status,error},requestId:`meta-finish-${event.id}-${event.attempts}`})}catch{return {status:'uncertain',error:'Could not record Meta delivery result'}}
 return {status,error};
}
