import {createHash} from 'node:crypto';
import {IntegrationError,must,requestJson,requireSandbox} from './core';
/** Stable order event IDs dedupe browser Pixel + server Conversions API. */
export const purchaseEventId=(orderId:string)=>`zymerce_purchase_${createHash('sha256').update(orderId).digest('hex').slice(0,32)}`;
export async function sendCapiPurchase(input:{orderId:string;value:number;eventTime:number;sourceUrl:string;phone?:string;fbp?:string;fbc?:string}){requireSandbox();if(!input.sourceUrl.startsWith('https://')&&!input.sourceUrl.startsWith('http://localhost'))throw new IntegrationError('Invalid event source URL');const pixel=must(process.env.META_PIXEL_ID,'META_PIXEL_ID'),token=must(process.env.META_CAPI_TOKEN,'META_CAPI_TOKEN');const phone=input.phone?.replace(/\D/g,'');const em=phone?createHash('sha256').update(phone.startsWith('880')?phone:`88${phone}`).digest('hex'):undefined;const payload={data:[{event_name:'Purchase',event_time:input.eventTime,event_id:purchaseEventId(input.orderId),event_source_url:input.sourceUrl,action_source:'website',user_data:{...(em?{ph:[em]}:{}),...(input.fbp?{fbp:input.fbp}:{}),...(input.fbc?{fbc:input.fbc}:{})},custom_data:{currency:'BDT',value:input.value}}]};const version=process.env.META_GRAPH_VERSION||'v24.0';if(!/^v\d+\.\d+$/.test(version))throw new IntegrationError('Invalid Meta API version');const url=new URL(`https://graph.facebook.com/${version}/${encodeURIComponent(pixel)}/events`);url.searchParams.set('access_token',token);const result=await requestJson(url.toString(),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});return {eventId:purchaseEventId(input.orderId),providerResponse:result}}
export async function adsInsights(datePreset:'today'|'yesterday'|'last_7d'|'last_30d'='last_7d'){requireSandbox();const account=must(process.env.META_AD_ACCOUNT_ID,'META_AD_ACCOUNT_ID'),token=must(process.env.META_AD_ACCESS_TOKEN,'META_AD_ACCESS_TOKEN'),version=process.env.META_GRAPH_VERSION||'v24.0';if(!/^\d+$/.test(account)||!/^v\d+\.\d+$/.test(version))throw new IntegrationError('Invalid Meta config');const url=new URL(`https://graph.facebook.com/${version}/act_${account}/insights`);url.searchParams.set('access_token',token);url.searchParams.set('fields','campaign_name,campaign_id,spend,impressions,clicks,actions');url.searchParams.set('level','campaign');url.searchParams.set('date_preset',datePreset);return requestJson(url.toString())}

/** Reply to a customer who recently messaged the business. This deliberately does not
 * support unsolicited marketing messages or messaging outside the standard reply window.
 * Token scope and channel ownership must be verified during Meta app onboarding.
 */
export async function replyToConversation(input:{channel:'messenger'|'instagram'|'whatsapp';accountId:string;contactId:string;text:string}){
 requireSandbox();if(!input.text.trim()||input.text.length>1500)throw new IntegrationError('Invalid message');
 const version=process.env.META_GRAPH_VERSION||'v24.0';if(!/^v\d+\.\d+$/.test(version))throw new IntegrationError('Invalid Meta Graph version');
 const token=input.channel==='whatsapp'?must(process.env.META_WHATSAPP_ACCESS_TOKEN,'META_WHATSAPP_ACCESS_TOKEN'):must(process.env.META_PAGE_ACCESS_TOKEN,'META_PAGE_ACCESS_TOKEN');
 const url=`https://graph.facebook.com/${version}/${encodeURIComponent(input.accountId)}/messages`;
 const body=input.channel==='whatsapp'?{messaging_product:'whatsapp',to:input.contactId,type:'text',text:{body:input.text}}:{messaging_type:'RESPONSE',recipient:{id:input.contactId},message:{text:input.text}};
 const result=await requestJson(url,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify(body)}) as Record<string,unknown>;
 const id=String(result.message_id||(result.messages as Array<{id?:string}>|undefined)?.[0]?.id||'');
 if(!id)throw new IntegrationError('Meta response missing message ID; reconcile before retry',502);
 return {externalId:id};
}
