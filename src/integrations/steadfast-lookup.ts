import {getSteadfastSettings} from '@/server/steadfast-config';
import 'server-only';
import {requestJson,must,IntegrationError} from '@/integrations/core';
/** Used after a timeout to check whether Steadfast already accepted an invoice. */
export async function lookupSteadfastInvoice(invoice:string){
 if(!/^[-\w]{3,60}$/.test(invoice))throw new IntegrationError('Invalid invoice');
 const settings=await getSteadfastSettings();const key=settings.apiKey,secret=settings.secretKey;
 return requestJson(`${settings.baseUrl}/status_by_invoice/${encodeURIComponent(invoice)}`,{headers:{'Api-Key':key,'Secret-Key':secret,'Accept':'application/json'}});
}
