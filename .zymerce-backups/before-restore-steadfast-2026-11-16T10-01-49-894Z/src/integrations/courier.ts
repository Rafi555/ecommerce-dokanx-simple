import {bdPhone,IntegrationError,must,requestJson,requireSandbox} from './core';
export type Shipment={invoice:string;name:string;phone:string;address:string;cod:number;note?:string};
export type ShipmentReceipt={provider:string;tracking:string;externalId:string;state:'submitted'};
export function validateShipment(s:Shipment){if(!/^[-\w]{3,60}$/.test(s.invoice))throw new IntegrationError('Invalid invoice');bdPhone(s.phone);if(!s.name.trim()||!s.address.trim()||s.address.length>250)throw new IntegrationError('Recipient name/address invalid');if(!Number.isFinite(s.cod)||s.cod<0)throw new IntegrationError('Invalid COD amount')}
/** Steadfast documentation: https://portal.packzy.com/api/v1/create_order. */
export async function bookSteadfast(s:Shipment):Promise<ShipmentReceipt>{
 const safeSandbox=process.env.INTEGRATIONS_MODE==='sandbox'&&process.env.NODE_ENV!=='production';
 const explicitLive=process.env.INTEGRATIONS_MODE==='live'&&process.env.COURIER_LIVE_ENABLED==='true';
 if(!safeSandbox&&!explicitLive)throw new IntegrationError('Steadfast booking disabled. Use local sandbox or explicitly enable live courier booking.',403);
 validateShipment(s);const key=must(process.env.STEADFAST_API_KEY,'STEADFAST_API_KEY');const secret=must(process.env.STEADFAST_SECRET_KEY,'STEADFAST_SECRET_KEY');const result=await requestJson('https://portal.packzy.com/api/v1/create_order',{method:'POST',headers:{'Api-Key':key,'Secret-Key':secret,'Content-Type':'application/json'},body:JSON.stringify({invoice:s.invoice,recipient_name:s.name,recipient_phone:bdPhone(s.phone),recipient_address:s.address,cod_amount:s.cod,delivery_type:0,note:s.note||''})}) as {consignment?:{consignment_id?:string|number;tracking_code?:string};status?:number};if(!result.consignment?.consignment_id)throw new IntegrationError('Steadfast did not return a consignment ID',502);return {provider:'steadfast',externalId:String(result.consignment.consignment_id),tracking:String(result.consignment.tracking_code||''),state:'submitted'}}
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
  const key=must(process.env.STEADFAST_API_KEY,'STEADFAST_API_KEY'),secret=must(process.env.STEADFAST_SECRET_KEY,'STEADFAST_SECRET_KEY');
  return requestJson(`https://portal.packzy.com/api/v1/status_by_trackingcode/${encodeURIComponent(ref)}`,{headers:{'Api-Key':key,'Secret-Key':secret}});
 }
 if(provider==='redx'){
  if(process.env.REDX_CONTRACT_CONFIRMED!=='true')throw new IntegrationError('REDX provider confirmation required',412);
  const token=must(process.env.REDX_API_TOKEN,'REDX_API_TOKEN');
  return requestJson(`https://openapi.redx.com.bd/v1.0.0-beta/parcel/track/${encodeURIComponent(ref)}`,{headers:{'API-ACCESS-TOKEN':`Bearer ${token.replace(/^Bearer\s+/i,'')}`}});
 }
 const token=must(process.env.PATHAO_ACCESS_TOKEN,'PATHAO_ACCESS_TOKEN');
 return requestJson(`https://courier-api-sandbox.pathao.com/aladdin/api/v1/orders/${encodeURIComponent(ref)}/info`,{headers:{Authorization:`Bearer ${token}`}});
}
