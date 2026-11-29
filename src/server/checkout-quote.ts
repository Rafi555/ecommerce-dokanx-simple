import 'server-only';
import type {CommerceDB} from '@/commerce/model';
import {execute} from '@/commerce/engine';
export type QuoteInput={items:{id:string;quantity:number}[];couponCode:string;division:string;district:string};
export function deliveryCharge(division:string){const inside=Number(process.env.DELIVERY_INSIDE_DHAKA_POISHA??7000);const outside=Number(process.env.DELIVERY_OUTSIDE_DHAKA_POISHA??13000);
 if(![inside,outside].every(v=>Number.isSafeInteger(v)&&v>=0&&v<=100000))throw Error('Invalid delivery fee configuration');
 return /^(ঢাকা|dhaka)$/i.test(division.trim())?inside:outside;}
export function quoteOrder(db:CommerceDB,input:QuoteInput){if(!Array.isArray(input.items)||input.items.length<1||input.items.length>40)throw Error('Invalid cart');
 if(!input.district?.trim()||!input.division?.trim())throw Error('Division and district required');
 const cloned=structuredClone(db);const result=execute(cloned,{type:'order.create',payload:{name:'Checkout Quote',phone:'01700000000',address:'Quote calculation only',channel:'storefront',lines:input.items.map(i=>({itemId:String(i.id),quantity:Number(i.quantity)})),shipping:deliveryCharge(input.division),couponCode:String(input.couponCode||'').trim()}});
 const o=result.result as {subtotal:number;discount:number;shipping:number;total:number};return {subtotal:o.subtotal,discount:o.discount,shipping:o.shipping,total:o.total};
}
