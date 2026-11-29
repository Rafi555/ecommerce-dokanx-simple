/** Operational integration records are stored inside CommerceDB, atomically with orders.
 * Provider secrets are never stored here; they come from server environment configuration.
 * Future MySQL adapter can map these contracts to normalized tables. */
export type Channel='messenger'|'instagram'|'whatsapp';
export type Conversation={id:string;channel:Channel;accountId:string;contactId:string;customerName:string;lastMessage:string;updatedAt:string;adId?:string;referral?:string;moderatorId?:string;orderIds:string[];status:'open'|'closed'};
export type InboxMessage={id:string;conversationId:string;externalId:string;direction:'in'|'out';text:string;at:string};
export type Campaign={id:string;name:string;kind:'group'|'product'|'manual';value:string;message:string;sendAfterDays:number;repeatEveryDays:number;maxPerRecipient:number;startsAt:string;status:'draft'|'active'|'paused';createdAt:string};
export type SmsDelivery={id:string;campaignId:string;customerId:string;phone:string;dueAt:string;status:'queued'|'sending'|'accepted'|'failed'|'uncertain'|'suppressed';attempts:number;providerId?:string;providerStatus?:number;lastError?:string;acceptedAt?:string};
export type Parcel={id:string;orderId:string;provider:'pathao'|'steadfast'|'redx'|'carrybee';externalId:string;tracking:string;status:'submitted'|'in_transit'|'delivered'|'returned'|'unknown';submittedAt:string;lastCheckedAt?:string;providerStatus?:string;reportedCod?:number;codMismatch?:boolean;reportedDeliveryCharge?:number;lastProviderEventAt?:string;events?:{key:string;type:string;status:string;at:string;stale:boolean;trackingMessage?:string}[]};
/** Courier reversal is not an ordinary order cancellation. The parcel may be physically in transit. */
export type CourierReturnRequest={
 id:string;orderId:string;parcelId:string;provider:'steadfast';
 reason:string;status:'submitting'|'uncertain'|'pending'|'approved'|'processing'|'completed'|'cancelled'|'failed';
 providerRequestId?:string;providerStatus?:string;createdAt:string;updatedAt:string;lastError?:string;
};
export type PaymentAttempt={id:string;orderId:string;amount:number;gateway:'sslcommerz';status:'pending'|'paid'|'failed'|'cancelled'|'review';createdAt:string;externalValidationId?:string;bankTranId?:string;lastCheckedAt?:string};
export type RefundRequest={id:string;returnId:string;paymentId:string;amount:number;providerRefundId:string;status:'requested'|'processing'|'completed'|'failed';createdAt:string};
export type ConversionRecord={id:string;orderId:string;eventId:string;status:'queued'|'sending'|'sent'|'failed'|'uncertain';attempts:number;lastError?:string;createdAt:string};
export type CourierBookingAttempt={orderId:string;provider:'steadfast'|'pathao'|'redx'|'carrybee';state:'calling'|'uncertain'|'failed'|'confirmed'|'cleared';startedAt:string;lastError?:string;verifiedReason?:string};
export type IntegrationState={conversations:Conversation[];messages:InboxMessage[];webhookIds:string[];campaigns:Campaign[];smsDeliveries:SmsDelivery[];smsOptOut:string[];parcels:Parcel[];bookingAttempts?:CourierBookingAttempt[];courierReturns?:CourierReturnRequest[];payments:PaymentAttempt[];refundRequests:RefundRequest[];conversions:ConversionRecord[]};
export function ensureIntegrations(db:{integrations?:IntegrationState}):IntegrationState{
 if(!db.integrations)db.integrations={conversations:[],messages:[],webhookIds:[],campaigns:[],smsDeliveries:[],smsOptOut:[],parcels:[],payments:[],refundRequests:[],conversions:[]};
 const i=db.integrations;
 i.conversations??=[];i.messages??=[];i.webhookIds??=[];i.campaigns??=[];i.smsDeliveries??=[];i.smsOptOut??=[];i.parcels??=[];i.bookingAttempts??=[];i.courierReturns??=[];i.payments??=[];i.refundRequests??=[];i.conversions??=[];
 return i;
}
