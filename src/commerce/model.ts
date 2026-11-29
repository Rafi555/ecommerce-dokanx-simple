import type {FinanceState} from './finance';
import type {IntegrationState} from '@/integrations/domain';
/** Milestone 2 canonical commerce contracts. Money is integer minor currency units (poisha). */
export type StateCode='new'|'call'|'confirmed'|'packing'|'courier'|'delivered'|'cancelled'|'returned';
export type StockItem={id:string; sku:string; name:string; category:string; price:number; cost:number; onHand:number; reserved:number; reorderAt:number; published:boolean;imageUrl?:string;description?:string; parentId?:string; attributes?:Record<string,string>};
export type Bundle={id:string;sku:string;name:string;price:number;components:{itemId:string;quantity:number}[];active:boolean};
export type Coupon={code:string;kind:'fixed'|'percent';amount:number;minimum:number;maxUses:number;used:number;active:boolean;startsAt?:string;endsAt?:string};
export type Promotion={id:string;title:string;kind:'product_discount'|'free_shipping'|'buy_x_get_y';discountValue:number;itemId?:string;minimum:number;active:boolean};
export type OrderLine={itemId:string;name:string;quantity:number;unitPrice:number;unitCost:number;bundleId?:string};
export type OrderRecord={id:string; customerId:string; name:string;phone:string;address:string;source:string;adId?:string;conversationId?:string;status:StateCode;channel:'storefront'|'landing'|'pos'|'inbox'|'manual';lines:OrderLine[];subtotal:number;discount:number;shipping:number;total:number;paid:number;cod:number;couponCode?:string;offerId?:string;manualDiscount?:number;baseShipping?:number;note:string;courier?:string;createdAt:string;updatedAt:string;stockReserved:boolean;stockCommitted:boolean};
export type StockMovement={id:string;itemId:string;delta:number;reason:string;orderId?:string;at:string};
export type ReturnRecord={id:string;orderId:string;items:{itemId:string;quantity:number;restock:boolean}[];refund:number;reason:string;createdAt:string;wasDelivered?:boolean};
export type CustomerRecord={id:string;name:string;phone:string;address:string;group:string;consent:boolean;createdAt:string};
export type MetaOutboxEvent={id:string;orderId:string;storefrontId:string;pixelId:string;amount:number;phoneHash:string;clientUserAgent:string;eventSourceUrl:string;fbp?:string;fbc?:string;clientIp?:string;status:'pending'|'sending'|'sent'|'uncertain'|'failed';attempts:number;createdAt:string;updatedAt:string;lastError?:string};
export type CommerceDB={version:number;sequence:number;categories?:string[];products:StockItem[];bundles:Bundle[];coupons:Coupon[];promotions:Promotion[];orders:OrderRecord[];customers:CustomerRecord[];movements:StockMovement[];returns:ReturnRecord[];idempotency:{key:string;result:unknown}[];metaOutbox?:MetaOutboxEvent[];orderEvents?:{id:string;orderId:string;kind:string;at:string;note:string}[];finance?:FinanceState;integrations?:IntegrationState};
export type Command={type:string;payload:Record<string,unknown>;requestId?:string};
export type ActionResult={ok:true;result:unknown;db:CommerceDB};
