import {getSteadfastSettings} from '@/server/steadfast-config';
import {bdPhone,IntegrationError,must,requestJson,requireSandbox} from './core';
export type Shipment={invoice:string;name:string;phone:string;address:string;cod:number;note?:string};
export type ShipmentReceipt={provider:string;tracking:string;externalId:string;state:'submitted'};
export function validateShipment(s:Shipment){if(!/^[-\w]{3,60}$/.test(s.invoice))throw new IntegrationError('Invalid invoice');bdPhone(s.phone);if(!s.name.trim()||!s.address.trim()||s.address.length>250)throw new IntegrationError('Recipient name/address invalid');if(!Number.isFinite(s.cod)||s.cod<0)throw new IntegrationError('Invalid COD amount')}
/** Steadfast documentation: https://portal.packzy.com/api/v1/create_order. */
export async function bookSteadfast(s:Shipment):Promise<ShipmentReceipt>{
 // Real booking must only be called after authenticated user confirmation and the atomic booking claim.
 // Every booking is real. The admin order action asks for explicit per-order confirmation.

 validateShipment(s);const settings=await getSteadfastSettings();const key=settings.apiKey,secret=settings.secretKey;const result=await requestJson(settings.baseUrl+'/create_order',{method:'POST',headers:{'Api-Key':key,'Secret-Key':secret,'Content-Type':'application/json'},body:JSON.stringify({invoice:s.invoice,recipient_name:s.name,recipient_phone:bdPhone(s.phone),recipient_address:s.address,cod_amount:s.cod,delivery_type:0,note:s.note||''})}) as {consignment?:{consignment_id?:string|number;tracking_code?:string};status?:number};if(!result.consignment?.consignment_id)throw new IntegrationError('Steadfast did not return a consignment ID',502);return {provider:'steadfast',externalId:String(result.consignment.consignment_id),tracking:String(result.consignment.tracking_code||''),state:'submitted'}}
/** Pathao requires a store, city, zone, weight and API token, not just an address. */
export async function bookPathao(s:Shipment,place:{storeId:number;city:number;zone:number;area?:number;weight:number;quantity:number}):Promise<ShipmentReceipt>{requireSandbox();validateShipment(s);const access=must(process.env.PATHAO_ACCESS_TOKEN,'PATHAO_ACCESS_TOKEN');const base='https://courier-api-sandbox.pathao.com';const result=await requestJson(base+'/aladdin/api/v1/orders',{method:'POST',headers:{Authorization:`Bearer ${access}`,'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({store_id:place.storeId,merchant_order_id:s.invoice,recipient_name:s.name,recipient_phone:bdPhone(s.phone),recipient_address:s.address,recipient_city:place.city,recipient_zone:place.zone,...(place.area?{recipient_area:place.area}:{}),delivery_type:48,item_type:2,item_quantity:place.quantity,item_weight:place.weight,amount_to_collect:s.cod,special_instruction:s.note||''})}) as {data?:{consignment_id?:string;tracking_code?:string}};if(!result.data?.consignment_id)throw new IntegrationError('Pathao did not return a consignment ID',502);return {provider:'pathao',externalId:String(result.data.consignment_id),tracking:String(result.data.tracking_code||''),state:'submitted'}}
/** REDX and CarryBee need provider-approved endpoint/credential confirmation. */
export function unsupportedCourier(provider:'redx'|'carrybee'):never{throw new IntegrationError(`${provider} live booking not enabled; provider-issued API contract needed`,501)}

/** REDX endpoint/payload are community documented; account contract must be confirmed
 * by provider before enabling, and this is intentionally not default-on.
 */
export async function bookRedx(s:Shipment,place:{areaId:number;areaName:string;weight:number;pickupStoreId?:number}):Promise<ShipmentReceipt>{
 requireSandbox();if(process.env.REDX_CONTRACT_CONFIRMED!=='true')throw new IntegrationError('REDX contract requires merchant confirmation',412);
 validateShipment(s);if(!Number.isSafeInteger(place.areaId)||place.areaId<=0||place.weight<=0||!place.areaName)throw new IntegrationError('REDX delivery area and weight required');
 const token=must(process.env.REDX_API_TOKEN,'REDX_API_TOKEN');
 const result=await requestJson('https://openapi.redx.com.bd/v1.0.0-beta/parcel',{method:'POST',headers:{'API-ACCESS-TOKEN':`Bearer ${token.replace(/^Bearer\s+/i,'')}`,'Content-Type':'application/json'},body:JSON.stringify({customer_name:s.name,customer_phone:bdPhone(s.phone),delivery_area:place.areaName,delivery_area_id:place.areaId,customer_address:s.address,cash_collection_amount:s.cod,parcel_weight:place.weight,value:s.cod,merchant_invoice_id:s.invoice,instruction:s.note||'',...(place.pickupStoreId?{pickup_store_id:place.pickupStoreId}:{})})}) as Record<string,unknown>;
 const tracking=String(result.tracking_id||result.trackingId||((result.data||{}) as Record<string,unknown>).tracking_id||'');
 if(!tracking)throw new IntegrationError('REDX booking response unknown; manually reconcile before retry',502);
 return {provider:'redx',externalId:tracking,tracking,state:'submitted'};
}
/** Read-only tracking API; unknown provider status never automatically changes finances. */
export async function courierTracking(provider:'steadfast'|'redx'|'pathao',ref:string){
 requireSandbox();if(!/^[-A-Za-z0-9]{3,120}$/.test(ref))throw new IntegrationError('Invalid tracking reference');
 if(provider==='steadfast'){
  const settings=await getSteadfastSettings();const key=settings.apiKey,secret=settings.secretKey;
  return requestJson(`${settings.baseUrl}/status_by_trackingcode/${encodeURIComponent(ref)}`,{headers:{'Api-Key':key,'Secret-Key':secret}});
 }
 if(provider==='redx'){
  if(process.env.REDX_CONTRACT_CONFIRMED!=='true')throw new IntegrationError('REDX provider confirmation required',412);
  const token=must(process.env.REDX_API_TOKEN,'REDX_API_TOKEN');
  return requestJson(`https://openapi.redx.com.bd/v1.0.0-beta/parcel/track/${encodeURIComponent(ref)}`,{headers:{'API-ACCESS-TOKEN':`Bearer ${token.replace(/^Bearer\s+/i,'')}`}});
 }
 const token=must(process.env.PATHAO_ACCESS_TOKEN,'PATHAO_ACCESS_TOKEN');
 return requestJson(`https://courier-api-sandbox.pathao.com/aladdin/api/v1/orders/${encodeURIComponent(ref)}/info`,{headers:{Authorization:`Bearer ${token}`}});
}

/** Steadfast POST /create_return_request returns HTTP 201 with {id,status}.
 * Do not retry an ambiguous network failure: the provider may have accepted it.
 */
export async function requestSteadfastReturn(invoice:string,reason:string):Promise<{id:string;status:string}>{
 if(!/^[A-Za-z0-9_-]{1,100}$/.test(invoice))throw new IntegrationError('Invalid Steadfast invoice',422);
 if(reason.trim().length<8||reason.length>500)throw new IntegrationError('Return reason must be 8-500 characters',422);
 const settings=await getSteadfastSettings();
 const response=await requestJson(`${settings.baseUrl}/create_return_request`,{
  method:'POST',headers:{'Api-Key':settings.apiKey,'Secret-Key':settings.secretKey,'Content-Type':'application/json','Accept':'application/json'},
  body:JSON.stringify({invoice,reason:reason.trim()})
 }) as {id?:string|number;status?:string};
 if(!response.id||!['pending','approved','processing','completed'].includes(String(response.status)))throw new IntegrationError('Steadfast did not confirm return request; check portal before retry',502);
 return {id:String(response.id),status:String(response.status)};
}
/** Read-only provider status lookup; we never infer physical receipt from this response. */
export async function steadfastReturnStatus(requestId:string):Promise<{status:string;id?:string|number}>{
 if(!/^\d+$/.test(requestId))throw new IntegrationError('Invalid Steadfast return request ID',422);
 const settings=await getSteadfastSettings();
 const response=await requestJson(`${settings.baseUrl}/get_return_request/${encodeURIComponent(requestId)}`,{
  headers:{'Api-Key':settings.apiKey,'Secret-Key':settings.secretKey,'Accept':'application/json'}
 }) as {status?:string;id?:string|number};
 if(!response||!['pending','approved','processing','completed','cancelled'].includes(String(response.status)))throw new IntegrationError('Provider return status not recognized; review manually',502);
 return {status:String(response.status),...(response.id===undefined?{}:{id:response.id})};
}
