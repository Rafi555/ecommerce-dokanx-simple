/** Converts documented Meta messaging webhook envelopes into the minimal internal event model.
 * Unknown message variants are ignored, never assigned invented ad IDs or phone numbers.
 */
export type Inbound={channel:'messenger'|'instagram'|'whatsapp';accountId:string;contactId:string;externalId:string;message:string;adId?:string;referral?:string;customerName?:string};
const s=(x:unknown)=>typeof x==='string'?x:'';
const obj=(x:unknown):Record<string,unknown>=>x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:{};
const list=(x:unknown):unknown[]=>Array.isArray(x)?x:[];
function referral(record:Record<string,unknown>){const r=obj(record.referral);const origin=obj(r.source);return {adId:s(r.ad_id)||s(origin.id)||undefined,referral:s(r.ref)||s(r.source)||undefined}}
export function extractMetaMessages(payload:unknown):Inbound[]{
 const root=obj(payload);const out:Inbound[]=[];
 if(root.object==='page'||root.object==='instagram'){
  for(const entry0 of list(root.entry)){
   const e=obj(entry0),accountId=s(e.id);for(const message0 of list(e.messaging)){
    const m=obj(message0),message=obj(m.message),sender=obj(m.sender),recipient=obj(m.recipient);
    if(message.is_echo===true)continue;
    const contactId=s(sender.id),externalId=s(message.mid)||s(m.id);if(!accountId||!contactId||!externalId)continue;
    const r=referral(m);out.push({channel:root.object==='instagram'?'instagram':'messenger',accountId:accountId||s(recipient.id),contactId,externalId,message:s(message.text),...r});
   }
  }
 }
 if(root.object==='whatsapp_business_account'){
  for(const e0 of list(root.entry))for(const change0 of list(obj(e0).changes)){
   const value=obj(obj(change0).value),meta=obj(value.metadata),accountId=s(meta.phone_number_id);
   const contacts=list(value.contacts).map(obj);for(const m0 of list(value.messages)){
    const m=obj(m0),from=s(m.from),externalId=s(m.id),body=s(obj(m.text).body);
    if(!from||!externalId||!accountId)continue;
    const r=referral(m);const contact=contacts.find(c=>s(c.wa_id)===from);
    out.push({channel:'whatsapp',accountId,contactId:from,externalId,message:body,customerName:s(obj(contact?.profile).name),...r});
   }
  }
 }
 return out.slice(0,500);
}
