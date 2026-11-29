import type {Channel} from '@/integrations/domain';
import {financeCommand} from './finance';
import type {CommerceDB,Command,OrderRecord,OrderLine,StateCode,StockItem,Bundle} from './model';

/** Pure command engine: all validation and stock rules live here, not in UI/API routes. */
export class CommerceError extends Error {constructor(message:string,public status=400){super(message)}}
const fail=(s:string):never=>{throw new CommerceError(s)};
const str=(v:unknown,max=180)=>{if(typeof v!=='string')return '';return v.trim().slice(0,max)};
const int=(v:unknown,min=0,max=1_000_000_000)=>{const n=Number(v);if(!Number.isSafeInteger(n)||n<min||n>max)fail('Invalid integer value');return n};
const today=()=>new Date().toISOString();
const safeImage=(value:unknown)=>{const url=str(value,500);if(!url)return undefined;try{const parsed=new URL(url);if(!['https:','http:'].includes(parsed.protocol))fail('Image URL must be http(s)')}catch{fail('Invalid image URL')}return url};
const id=(db:CommerceDB,prefix:string)=>`${prefix}-${++db.sequence}`;
const product=(db:CommerceDB,pid:string)=>db.products.find(p=>p.id===pid)||fail(`Product not found: ${pid}`);
const bundle=(db:CommerceDB,bid:string)=>db.bundles.find(b=>b.id===bid)||fail(`Bundle not found: ${bid}`);
const order=(db:CommerceDB,oid:string)=>db.orders.find(o=>o.id===oid)||fail(`Order not found: ${oid}`);
const requireState=(o:OrderRecord,states:StateCode[])=>{if(!states.includes(o.status))fail(`Operation not allowed in status ${o.status}`)};
const qtyRequirements=(db:CommerceDB,lines:OrderLine[])=>{const req=new Map<string,number>();for(const line of lines){const parts=line.bundleId?bundle(db,line.bundleId).components:[{itemId:line.itemId,quantity:1}];for(const c of parts){const qty=c.quantity*line.quantity;req.set(c.itemId,(req.get(c.itemId)||0)+qty)}}return req};
function reserve(db:CommerceDB,lines:OrderLine[]){const req=qtyRequirements(db,lines);for(const [pid,q] of req){const p=product(db,pid);if(p.onHand-p.reserved<q)fail(`Insufficient available stock: ${p.name}`)}for(const [pid,q] of req)product(db,pid).reserved+=q;}
function release(db:CommerceDB,lines:OrderLine[]){for(const [pid,q] of qtyRequirements(db,lines)){const p=product(db,pid);if(p.reserved<q)fail('Reservation inconsistency');p.reserved-=q}}
function commitStock(db:CommerceDB,o:OrderRecord){const req=qtyRequirements(db,o.lines);for(const [pid,q] of req){const p=product(db,pid);if(p.reserved<q||p.onHand<q)fail('Insufficient reserved stock');p.reserved-=q;p.onHand-=q;db.movements.unshift({id:id(db,'MOV'),itemId:pid,delta:-q,reason:'order_dispatch',orderId:o.id,at:today()})}o.stockReserved=false;o.stockCommitted=true}
function orderLine(db:CommerceDB,raw:unknown,allowOverride=false):OrderLine {if(!raw||typeof raw!=='object')fail('Invalid order line');const input=raw as Record<string,unknown>,qty=int(input.quantity,1,10000),itemId=str(input.itemId);if(itemId.startsWith('B-')){const b=bundle(db,itemId);if(!b.active)fail('Inactive bundle');return {itemId:b.id,bundleId:b.id,name:b.name,quantity:qty,unitPrice:allowOverride&&input.unitPrice!==undefined?int(input.unitPrice,1,100000000):b.price,unitCost:b.components.reduce((a,c)=>a+product(db,c.itemId).cost*c.quantity,0)}}const p=product(db,itemId);if(!p.published)fail('Product not available for sale');return {itemId:p.id,name:p.name,quantity:qty,unitPrice:allowOverride&&input.unitPrice!==undefined?int(input.unitPrice,1,100000000):p.price,unitCost:p.cost}}
function discountFor(db:CommerceDB,code:string,subtotal:number,existingCode=false){if(!code)return 0;const c=db.coupons.find(c=>c.code===code.toUpperCase());if(!c)return fail('Coupon not found or inactive');if(!c.active)fail('Coupon not found or inactive');const now=today();if(c.startsAt&&c.startsAt>now||c.endsAt&&c.endsAt<now||(!existingCode&&c.used>=c.maxUses)||subtotal<c.minimum)fail('Coupon not eligible');return Math.min(subtotal,c.kind==='fixed'?c.amount:Math.floor(subtotal*c.amount/100))}
function totals(db:CommerceDB,lines:OrderLine[],shipping:number,code:string,existingCoupon=false,manualDiscount=0){
 const subtotal=lines.reduce((a,l)=>a+l.unitPrice*l.quantity,0);
 // One automatically eligible offer at most; coupons do not stack with automatic offers.
 const eligible=db.promotions.filter(p=>p.active&&subtotal>=p.minimum&&(
 p.kind==='free_shipping'||(p.kind==='product_discount'&&lines.some(l=>l.itemId===p.itemId))));
 const ranked=eligible.map(p=>({p,benefit:p.kind==='free_shipping'?shipping:Math.floor(lines.filter(l=>l.itemId===p.itemId).reduce((a,l)=>a+l.unitPrice*l.quantity,0)*p.discountValue/100)})).sort((a,b)=>b.benefit-a.benefit);
 const offer=code?undefined:ranked[0];const appliedShipping=offer?.p.kind==='free_shipping'?0:shipping;
 const automatic=discountFor(db,code,subtotal,existingCoupon)+(offer?.p.kind==='product_discount'?offer.benefit:0);
 if(manualDiscount>subtotal-automatic)fail('Manual discount exceeds remaining item value');
 const discount=automatic+manualDiscount;
 return {subtotal,discount,shipping:appliedShipping,total:subtotal-discount+appliedShipping,offerId:offer?.p.id}
}
/** Manual order status changes must never manufacture provider/COD outcomes. */
const editableStatuses:StateCode[]=['new','call','confirmed','packing'];
const hasFinancialActivity=(db:CommerceDB,o:OrderRecord)=>o.paid>0||
 (db.finance?.collections||[]).some(x=>x.orderId===o.id)||
 (db.finance?.courierSettlements||[]).some(x=>x.orderId===o.id)||
 (db.finance?.refundPayments||[]).some(x=>db.returns.some(r=>r.id===x.returnId&&r.orderId===o.id))||
 (db.integrations?.payments||[]).some(x=>x.orderId===o.id&&['paid','review'].includes(x.status));
function doCommand(db:CommerceDB,c:Command):unknown {const p=c.payload||{};
if(['finance.collection','finance.expense','finance.expenseCategory','finance.cashAdjustment','finance.assetCreate','courier.charge','courier.settle','supplier.bill','supplier.payment','finance.refundPaid'].includes(c.type)) return financeCommand(db,c.type,p);
if((c.type.startsWith('inbox.')&&c.type!=='inbox.createOrder')||c.type.startsWith('sms.')||c.type.startsWith('payment.')||c.type.startsWith('meta.')||c.type==='courier.booked'||c.type==='courier.track'||c.type==='courier.bookingBegin'||c.type==='courier.bookingOutcome'||c.type==='courier.bookingRelease'||c.type==='courier.confirmBooking'||c.type==='courier.steadfastWebhook'||c.type.startsWith('courier.return'))return integrationCommand(db,c.type,p);
switch(c.type){
case 'inbox.createOrder': {
  // Create a draft order through the exact same validated stock/order engine as POS/storefront.
  const convId=str(p.conversationId,220);
  const conv=db.integrations?.conversations.find(x=>x.id===convId);
  if(!conv)throw new CommerceError('Conversation not found');
  const created=doCommand(db,{type:'order.create',payload:{...p,channel:'inbox',source:conv.channel,adId:conv.adId||'',conversationId:convId}}) as OrderRecord;
  if(!conv.orderIds.includes(created.id))conv.orderIds.push(created.id);
  return created;
}
case 'category.create': {const name=str(p.name,80);if(!name)fail('Category name required');const all=[...(db.categories||[]),...db.products.map(x=>x.category)];if(all.some(x=>x.toLocaleLowerCase()===name.toLocaleLowerCase()))fail('Category already exists');db.categories=[...(db.categories||[]),name];return {name}}
case 'category.rename': {const oldName=str(p.oldName,80),name=str(p.name,80);if(!oldName||!name)fail('Category name required');const all=[...(db.categories||[]),...db.products.map(x=>x.category)];if(!all.includes(oldName))fail('Category not found');if(all.some(x=>x!==oldName&&x.toLocaleLowerCase()===name.toLocaleLowerCase()))fail('Category already exists');db.categories=[...new Set([...(db.categories||[]).filter(x=>x!==oldName),name])];for(const item of db.products)if(item.category===oldName)item.category=name;return {name}}
case 'category.delete': {const name=str(p.name,80);if(db.products.some(x=>x.category===name))fail('Category is used by products');if(!(db.categories||[]).includes(name))fail('Category not found');db.categories=db.categories!.filter(x=>x!==name);return {name}}
case 'product.create': {const name=str(p.name),used=new Set([...db.products.map(x=>x.sku.toLowerCase()),...db.bundles.map(x=>x.sku.toLowerCase())]);let sku=str(p.sku,60);if(!sku){let n=1;for(const x of used){const m=/^prd-(\d+)$/i.exec(x);if(m)n=Math.max(n,Number(m[1])+1)}while(used.has(('PRD-'+String(n).padStart(5,'0')).toLowerCase()))n++;sku='PRD-'+String(n).padStart(5,'0')}if(!name)fail('Name required');if(db.products.some(i=>i.sku.toLowerCase()===sku.toLowerCase())||db.bundles.some(b=>b.sku.toLowerCase()===sku.toLowerCase()))fail('SKU already used');const parentId=str(p.parentId)||undefined;if(parentId){const parent=product(db,parentId);if(parent.parentId)fail('Variant parent must be a main product')}const o:StockItem={id:id(db,'P'),sku,name,category:str(p.category)||'অন্যান্য',price:int(p.price),cost:int(p.cost),onHand:int(p.onHand,0,1000000),reserved:0,reorderAt:int(p.reorderAt??5,0,1000000),published:p.published!==false,imageUrl:safeImage(p.imageUrl),description:str(p.description,1200),parentId,attributes:typeof p.attributes==='object'&&p.attributes!==null?p.attributes as Record<string,string>:undefined};db.products.unshift(o);return o}
case 'product.update': {const o=product(db,str(p.id));if(p.sku!==undefined&&str(p.sku)!==o.sku){const sku=str(p.sku);if(!sku||(db.products.some(x=>x.id!==o.id&&x.sku.toLowerCase()===sku.toLowerCase())||db.bundles.some(x=>x.sku.toLowerCase()===sku.toLowerCase())))fail('Duplicate/empty SKU');o.sku=sku}if(p.name!==undefined){if(!str(p.name))fail('Name required');o.name=str(p.name)}if(p.category!==undefined){const category=str(p.category,80);if(!category)fail('Category required');o.category=category}if(p.price!==undefined)o.price=int(p.price);if(p.cost!==undefined)o.cost=int(p.cost);if(p.reorderAt!==undefined)o.reorderAt=int(p.reorderAt);if(p.published!==undefined)o.published=!!p.published;if(p.imageUrl!==undefined)o.imageUrl=safeImage(p.imageUrl);if(p.description!==undefined)o.description=str(p.description,1200);if(p.attributes!==undefined&&p.attributes&&typeof p.attributes==='object')o.attributes=p.attributes as Record<string,string>;return o}
case 'stock.adjust': {const o=product(db,str(p.itemId)),delta=int(p.absolute,0,1000000)-o.onHand;if(o.onHand+delta<o.reserved)fail('Cannot reduce stock below reservations');o.onHand+=delta;db.movements.unshift({id:id(db,'MOV'),itemId:o.id,delta,reason:str(p.reason)||'manual_adjustment',at:today()});return o}
case 'bundle.create': {const sku=str(p.sku,60),name=str(p.name),parts=Array.isArray(p.components)?p.components:[];if(!sku||!name||parts.length<2)fail('Bundle requires name, SKU and two components');if(db.products.some(x=>x.sku===sku)||db.bundles.some(x=>x.sku===sku))fail('Duplicate SKU');const components=parts.map((c:unknown)=>{const v=c as Record<string,unknown>,itemId=str(v.itemId);product(db,itemId);return {itemId,quantity:int(v.quantity,1,10000)}});if(new Set(components.map(c=>c.itemId)).size!==components.length)fail('Duplicate bundle component');const b:Bundle={id:id(db,'B'),sku,name,price:int(p.price),components,active:true};db.bundles.unshift(b);return b}
case 'coupon.create': {const code=str(p.code,40).toUpperCase();if(!/^[A-Z0-9_-]{3,40}$/.test(code)||db.coupons.some(c=>c.code===code))fail('Invalid or duplicate coupon');const kind:'percent'|'fixed'=p.kind==='percent'?'percent':'fixed',amount=int(p.amount,1,kind==='percent'?100:100000000),c={code,kind,amount,minimum:int(p.minimum??0),maxUses:int(p.maxUses??100,1,1000000),used:0,active:true};db.coupons.unshift(c);return c}
case 'customer.group': {const c=db.customers.find(x=>x.id===str(p.id))||fail('Customer not found');c.group=str(p.group,80)||fail('Group name required');return c}
case 'customer.create': {const name=str(p.name),phone=str(p.phone,20);if(!name||!/^\+?[0-9]{10,15}$/.test(phone))fail('Valid name and phone required');if(db.customers.some(c=>c.phone===phone))fail('Customer phone already exists');const c={id:id(db,'C'),name,phone,address:str(p.address,400),group:str(p.group)||'নতুন',consent:p.consent===true,createdAt:today()};db.customers.unshift(c);return c}
case 'order.create': case 'pos.checkout': {const name=str(p.name),phone=str(p.phone,20),address=str(p.address,400);if(!name||!/^\+?[0-9]{10,15}$/.test(phone))fail('Valid name and phone required');const raw=Array.isArray(p.lines)?p.lines:[];if(!raw.length||raw.length>50)fail('At least one product is required');const lines=raw.map(x=>orderLine(db,x,c.type==='order.create'&&!['storefront','landing','inbox'].includes(str(p.channel))));const shipping=int(p.shipping||0,0,10000000),code=str(p.couponCode,40).toUpperCase(),manualDiscount=int(p.manualDiscount??0,0,100000000),calc=totals(db,lines,shipping,code,false,manualDiscount);if(calc.total<=0)fail('Order total must be positive');if(p.expectedTotal!==undefined&&int(p.expectedTotal)!==calc.total)fail('Checkout total changed; refresh quote before submitting');const paid=int(p.paid||0,0,calc.total);reserve(db,lines);let customer=db.customers.find(c=>c.phone===phone);if(!customer){customer={id:id(db,'C'),name,phone,address,group:'নতুন',consent:false,createdAt:today()};db.customers.unshift(customer)}const order:OrderRecord={id:id(db,'ORD'),customerId:customer.id,name,phone,address,source:str(p.source)||'Manual',adId:str(p.adId)||undefined,conversationId:str(p.conversationId)||undefined,channel:c.type==='pos.checkout'?'pos':(['storefront','landing','inbox'].includes(str(p.channel))?str(p.channel) as OrderRecord['channel']:'manual'),status:c.type==='pos.checkout'?'delivered':'new',lines,...calc,manualDiscount,baseShipping:shipping,paid,cod:calc.total-paid,couponCode:code||undefined,note:str(p.note,800),createdAt:today(),updatedAt:today(),stockReserved:true,stockCommitted:false};db.orders.unshift(order);
 const metaEventId=str(p.metaEventId,100),metaPixelId=str(p.metaPixelId,40);if(p.metaConsent===true&&/^zymerce_purchase_[a-f0-9]{32}$/.test(metaEventId)&&/^\d{6,30}$/.test(metaPixelId)&&str(p.metaPhoneHash,64).length===64){
  db.metaOutbox ||= [];if(!db.metaOutbox.some(e=>e.id===metaEventId))db.metaOutbox.push({id:metaEventId,orderId:order.id,storefrontId:'default',pixelId:metaPixelId,amount:order.total,phoneHash:str(p.metaPhoneHash,64),clientUserAgent:str(p.metaUserAgent,500),eventSourceUrl:str(p.metaSourceUrl,500),fbp:str(p.metaFbp,200)||undefined,fbc:str(p.metaFbc,200)||undefined,clientIp:str(p.metaClientIp,45)||undefined,status:'pending',attempts:0,createdAt:today(),updatedAt:today()});
 }
 if(code)db.coupons.find(x=>x.code===code)!.used++;if(c.type==='pos.checkout')commitStock(db,order);return order}
case 'order.status': {
 const o=order(db,str(p.id)),next=str(p.status) as StateCode;
 if(!(['new','call','confirmed','packing','courier','delivered','returned','cancelled'] as string[]).includes(next))fail('Invalid order status');
 if(next===o.status)return o;
 if(db.integrations?.bookingAttempts?.some(a=>a.orderId===o.id&&['calling','uncertain'].includes(a.state)))fail('Courier booking unresolved; reconcile before changing status');
 if(o.status==='cancelled')fail('Cancelled order must be restored first');
 if(o.status==='returned')fail('Returned order cannot be reopened; create a new order');
 if(next==='returned')fail('Physical receipt required; use order.manualReturn');
 if(editableStatuses.includes(next)){
  if(!editableStatuses.includes(o.status)||!o.stockReserved||o.stockCommitted)fail('Dispatched inventory cannot be rewound through order status');
 }else if(next==='courier'||next==='delivered'){
  if(!editableStatuses.includes(o.status)&&o.status!=='courier')fail('Invalid transition: terminal state');
  if(o.stockReserved)commitStock(db,o);
  if(!o.stockCommitted)fail('Cannot dispatch without committed stock');
  // A manual dispatch is NOT a provider booking.
  if(next==='courier'&&!o.courier)o.courier=str(p.courier,80)||'manual';
 }else if(next==='cancelled'){
  if(!editableStatuses.includes(o.status)||o.stockCommitted||!o.stockReserved)fail('Dispatched order requires return processing, not cancellation');
  if(db.integrations?.parcels.some(x=>x.orderId===o.id)||db.integrations?.bookingAttempts?.some(x=>x.orderId===o.id&&x.state!=='cleared'))fail('Courier booking must be reconciled before cancellation');
  if(hasFinancialActivity(db,o))fail('Paid or unsettled order requires financial reconciliation before cancellation');
  release(db,o.lines);o.stockReserved=false;
  if(o.couponCode){const coupon=db.coupons.find(x=>x.code===o.couponCode);if(coupon)coupon.used=Math.max(0,coupon.used-1)}
 }else fail('Invalid order transition');
 const previous=o.status;o.status=next;o.updatedAt=today();
 db.orderEvents??=[];db.orderEvents.push({id:id(db,'OE'),orderId:o.id,kind:'manual_status',at:today(),note:previous+' -> '+next+'; provider tracking and COD unchanged'});
 return o;
}
case 'order.manualReturn': {
 const o=order(db,str(p.id));requireState(o,['courier','delivered']);
 if(p.physicallyReceived!==true)fail('Physical receipt required before marking returned');
 if(typeof p.restock!=='boolean')fail('Inspection / restock decision required');
 if(!o.stockCommitted||o.stockReserved)fail('Return requires dispatched inventory');
 if(hasFinancialActivity(db,o))fail('Financial reconciliation required before manual return');
 if(db.returns.some(r=>r.orderId===o.id))fail('Prior return must be reconciled first');
 const reason=str(p.reason,300);if(reason.length<8)fail('Return reason must be at least 8 characters');
 const result=doCommand(db,{type:'order.return',payload:{id:o.id,items:o.lines.map(l=>({itemId:l.itemId,quantity:l.quantity,restock:p.restock})),refund:0,reason}});
 db.orderEvents??=[];db.orderEvents.push({id:id(db,'OE'),orderId:o.id,kind:'manual_return_received',at:today(),note:p.restock?'Physical return received; goods restocked':'Physical return received; not restocked'});
 return result;
}
/** Manual closure is a single atomic document transaction: release/restore inventory,
 * record verified offline refund, charge recovery and remaining customer credit.
 * It NEVER posts provider return status or COD settlement. */
case 'order.close': {
 const o=order(db,str(p.id));const kind=str(p.kind);
 if(kind!=='cancelled'&&kind!=='returned')fail('Invalid closure type');
 const closureKind=kind as 'cancelled'|'returned';
 if(o.status==='cancelled'||o.status==='returned'||db.finance?.orderClosures?.some(x=>x.orderId===o.id))fail('Order already closed');
 const deliveryCost=int(p.deliveryCost??0,0,100000000),extraCost=int(p.extraCost??0,0,100000000),refund=int(p.refund??0,0,100000000);
 if(typeof p.restock!=='boolean')fail('Restock selection required');
 const f=db.finance??(db.finance={collections:[],expenses:[],courierCharges:[],courierSettlements:[],supplierBills:[],supplierPayments:[],refundPayments:[]});
 f.orderClosures??=[];
 const advancePaid=o.paid+f.collections.filter(x=>x.orderId===o.id).reduce((a,x)=>a+x.amount,0);
 if(refund>advancePaid)fail('Refund exceeds advance paid');
 if(f.courierSettlements.some(x=>x.orderId===o.id)||db.integrations?.payments.some(x=>x.orderId===o.id&&x.status==='review')||db.integrations?.refundRequests.some(x=>db.returns.some(r=>r.id===x.returnId&&r.orderId===o.id)))fail('Existing courier/gateway settlement needs separate reconciliation');
 if(f.refundPayments.some(x=>x.orderId===o.id)||db.returns.some(x=>x.orderId===o.id))fail('Previous partial return or refund must be reconciled');
 if(kind==='cancelled'){
  if(!editableStatuses.includes(o.status)||!o.stockReserved||o.stockCommitted)fail('Dispatched order must use Returned, not Cancelled');
  if(db.integrations?.parcels.some(x=>x.orderId===o.id)||db.integrations?.bookingAttempts?.some(x=>x.orderId===o.id&&x.state!=='cleared'))fail('Courier booking must be reconciled before cancellation');
  release(db,o.lines);o.stockReserved=false;
  if(o.couponCode){const coupon=db.coupons.find(x=>x.code===o.couponCode);if(coupon)coupon.used=Math.max(0,coupon.used-1)}
 }else{
  requireState(o,['courier','delivered']);
  if(!o.stockCommitted||o.stockReserved)fail('Return requires dispatched inventory');
  // Confirming this modal asserts physical receipt. Never restock on courier API status alone.
  if(p.physicallyReceived!==true)fail('Physical receipt confirmation required');
  doCommand(db,{type:'order.return',payload:{id:o.id,items:o.lines.map(l=>({itemId:l.itemId,quantity:l.quantity,restock:p.restock})),refund:0,reason:'Manual full-order return; physically received'}});
 }
 const recoveredCharges=Math.min(advancePaid-refund,deliveryCost+extraCost);
 const customerCredit=advancePaid-refund-recoveredCharges;
 const previous=kind==='returned'?'dispatched':o.status;
 o.status=closureKind;o.updatedAt=today();
 const closure={id:id(db,'CLS'),orderId:o.id,kind:closureKind,advancePaid,deliveryCost,extraCost,refund,recoveredCharges,customerCredit,restock:p.restock as boolean,at:today()};
 f.orderClosures.unshift(closure);
 db.orderEvents??=[];db.orderEvents.push({id:id(db,'OE'),orderId:o.id,kind:'manual_closure',at:today(),note:previous+' -> '+kind+'; provider status and COD settlement unchanged; financial closure '+closure.id});
 return closure;
}
case 'order.restore': {
 const o=order(db,str(p.id));requireState(o,['cancelled']);
 // A cancelled, pre-dispatch order released its stock. Never restore delivered,
 // returned, refunded or externally booked parcels through this shortcut.
 if(o.stockCommitted||o.stockReserved||o.courier)fail('Dispatched order cannot use simple restoration');
 if(db.integrations?.parcels.some(x=>x.orderId===o.id)||db.integrations?.bookingAttempts?.some(x=>x.orderId===o.id&&x.state!=='cleared'))fail('Courier booking must be reconciled before restoring');
 if(db.finance?.orderClosures?.some(x=>x.orderId===o.id))fail('Financially closed order cannot use simple restoration');
 if(db.returns.some(x=>x.orderId===o.id)||(db.finance?.refundPayments||[]).some(x=>x.orderId===o.id)||db.integrations?.refundRequests?.some(x=>db.returns.some(r=>r.id===x.returnId&&r.orderId===o.id)))fail('Refunded or returned order cannot use simple restoration');
 if(o.couponCode){const coupon=db.coupons.find(x=>x.code===o.couponCode);if(!coupon||!coupon.active||coupon.used>=coupon.maxUses||(coupon.startsAt&&Date.parse(coupon.startsAt)>Date.now())||(coupon.endsAt&&Date.parse(coupon.endsAt)<Date.now()))fail('Original coupon is unavailable; make a new order instead');}
 reserve(db,o.lines);o.stockReserved=true;o.status='new';o.updatedAt=today();
 if(o.couponCode)db.coupons.find(x=>x.code===o.couponCode)!.used++;
 db.orderEvents??=[];db.orderEvents.push({id:id(db,'OE'),orderId:o.id,kind:'restored',at:today(),note:'Restored cancelled order and reserved stock'});
 return o;
}
case 'tracking.claim':{const event=(db.metaOutbox||[]).find(e=>e.id===str(p.id,120))||fail('Tracking event missing');if(event.status!=='pending'&&event.status!=='failed')fail('Tracking event is not pending');if(event.attempts>=4)fail('Retry limit reached');event.status='sending';event.attempts++;event.updatedAt=today();return event}
case 'tracking.finish':{const event=(db.metaOutbox||[]).find(e=>e.id===str(p.id,120))||fail('Tracking event missing');if(event.status!=='sending')fail('Tracking event is not sending');const status=str(p.status);if(!['sent','failed','uncertain'].includes(status))fail('Invalid event outcome');event.status=status as typeof event.status;event.updatedAt=today();event.lastError=str(p.error,250)||undefined;return event}
case 'order.note': {const o=order(db,str(p.id));o.note=str(p.note,800);o.updatedAt=today();return o}
case 'order.edit': {const o=order(db,str(p.id));requireState(o,['new','call','confirmed','packing']);if(db.integrations?.parcels.some(a=>a.orderId===o.id)||db.integrations?.bookingAttempts?.some(a=>a.orderId===o.id&&a.state!=='cleared'))fail('Courier booking exists or is unresolved; cannot edit order');const raw=Array.isArray(p.lines)?p.lines:[];const lines=raw.length?raw.map(x=>orderLine(db,x,true)):o.lines;
 const code=p.couponCode!==undefined?str(p.couponCode).toUpperCase():o.couponCode||'';
 const shipping=p.shipping!==undefined?int(p.shipping):o.baseShipping??o.shipping;
 const manualDiscount=p.manualDiscount!==undefined?int(p.manualDiscount,0,100000000):o.manualDiscount||0;
 const calc=totals(db,lines,shipping,code,!!code&&code===o.couponCode,manualDiscount);
 const collected=(db.finance?.collections||[]).filter(c=>c.orderId===o.id).reduce((a,c)=>a+c.amount,0);
 if(o.paid+collected>calc.total)fail('Recorded payment exceeds updated order total');if(o.stockReserved)release(db,o.lines);reserve(db,lines);if(o.couponCode!==code){if(o.couponCode){const prev=db.coupons.find(x=>x.code===o.couponCode);if(prev)prev.used=Math.max(0,prev.used-1)}if(code)db.coupons.find(x=>x.code===code)!.used++}o.lines=lines;Object.assign(o,calc);o.manualDiscount=manualDiscount;o.baseShipping=shipping;o.cod=o.total-o.paid-collected;o.couponCode=code||undefined;if(p.address!==undefined){if(!str(p.address,400))fail('Delivery address required');o.address=str(p.address,400)}o.updatedAt=today();return o}
case 'order.return': {const o=order(db,str(p.id));requireState(o,['courier','delivered']);const raw=Array.isArray(p.items)?p.items:[];if(!raw.length)fail('Return items required');const prior=db.returns.filter(r=>r.orderId===o.id);const already=new Map<string,number>();for(const r of prior)for(const it of r.items)already.set(it.itemId,(already.get(it.itemId)||0)+it.quantity);const items=raw.map((r:unknown)=>{const v=r as Record<string,unknown>,itemId=str(v.itemId),quantity=int(v.quantity,1,10000);const original=o.lines.filter(l=>l.itemId===itemId).reduce((a,l)=>a+l.quantity,0);if(!original||quantity+(already.get(itemId)||0)>original)fail('Return exceeds purchased quantity');already.set(itemId,(already.get(itemId)||0)+quantity);return {itemId,quantity,restock:v.restock===true}});const refund=int(p.refund??0,0,o.total);if(prior.reduce((a,r)=>a+r.refund,0)+refund>o.total)fail('Refund exceeds order total');for(const it of items){if(!it.restock)continue;const line=o.lines.find(l=>l.itemId===it.itemId)!;const parts=line.bundleId?bundle(db,line.bundleId).components:[{itemId:it.itemId,quantity:1}];for(const comp of parts){const item=product(db,comp.itemId),q=it.quantity*comp.quantity;item.onHand+=q;db.movements.unshift({id:id(db,'MOV'),itemId:item.id,delta:q,reason:'return_restock',orderId:o.id,at:today()})}}const r={id:id(db,'RET'),orderId:o.id,items,refund,reason:str(p.reason)||'Customer return',createdAt:today(),wasDelivered:o.status==='delivered'};db.returns.unshift(r);const totalLines=o.lines.reduce((a,l)=>a+l.quantity,0);if([...already.values()].reduce((a,b)=>a+b,0)>=totalLines)o.status='returned';o.updatedAt=today();return r}
case 'promotion.create': {const kind=str(p.kind);if(!['product_discount','free_shipping'].includes(kind))fail('Supported promotion types: product discount or free shipping');const itemId=str(p.itemId)||undefined;if(kind==='product_discount'){if(!itemId)return fail('Select a product for the discount');product(db,itemId)}const promotion={id:id(db,'OFFER'),title:str(p.title),kind:kind as 'product_discount'|'free_shipping',discountValue:kind==='product_discount'?int(p.discountValue,1,100):0,minimum:int(p.minimum||0),itemId,active:true};if(!promotion.title)fail('Title required');db.promotions.unshift(promotion);return promotion}
case 'promotion.toggle':{const promo=db.promotions.find(x=>x.id===str(p.id))||fail('Promotion not found');promo.active=!!p.active;return promo}
default:fail(`Unsupported action: ${c.type}`)
}}
/** Clone first: failed commands never mutate persisted state. */
export function execute(current:CommerceDB,command:Command):{db:CommerceDB;result:unknown}{
 if(!command||!command.type||typeof command.payload!=='object'||!command.payload)fail('Malformed command');
 if(command.requestId&&current.idempotency.some(x=>x.key===command.requestId)){return {db:current,result:current.idempotency.find(x=>x.key===command.requestId)!.result}}
 const db:CommerceDB=structuredClone(current);const result=doCommand(db,command);
 if(command.requestId){db.idempotency.push({key:command.requestId,result});if(db.idempotency.length>2000)db.idempotency.splice(0,500)}
 return {db,result};
}
export function available(item:StockItem){return item.onHand-item.reserved}
export function availableBundle(db:CommerceDB,b:Bundle){return Math.min(...b.components.map(c=>Math.floor(available(product(db,c.itemId))/c.quantity)))}


const integrationBdPhone=(v:string)=>{const raw=v.replace(/[\s()+-]/g,'');const local=raw.startsWith('880')?'0'+raw.slice(3):raw;if(!/^01[3-9]\d{8}$/.test(local))throw new CommerceError('Invalid Bangladesh phone');return local};
function ensureIntegrations(db:CommerceDB){if(!db.integrations)db.integrations={conversations:[],messages:[],webhookIds:[],campaigns:[],smsDeliveries:[],smsOptOut:[],parcels:[],payments:[],refundRequests:[],conversions:[]};return db.integrations}

/** Pure transactional workflow commands. Never call external APIs during a JSON transaction. */
const bad=(m:string):never=>{throw new CommerceError(m)};
const integrationText=(v:unknown,n=500)=>typeof v==='string'?v.trim().slice(0,n):'';
const integrationNumber=(v:unknown,min=0,max=1_000_000_000)=>{const x=Number(v);if(!Number.isSafeInteger(x)||x<min||x>max)bad('Invalid numeric value');return x};
const integrationKey=(db:CommerceDB,prefix:string)=>`${prefix}-${++db.sequence}`;
const integrationNow=()=>new Date().toISOString();
const integrationOrder=(db:CommerceDB,id:string)=>db.orders.find(x=>x.id===id)||bad('Order not found');
function integrationCommand(db:CommerceDB,type:string,p:Record<string,unknown>):unknown{
 const i=ensureIntegrations(db);i.refundRequests??=[];i.bookingAttempts??=[];i.courierReturns??=[];
 switch(type){
 case 'inbox.ingest':{
  const channel=integrationText(p.channel) as Channel,accountId=integrationText(p.accountId,100),contactId=integrationText(p.contactId,100),externalId=integrationText(p.externalId,200);
  if(!['messenger','instagram','whatsapp'].includes(channel)||!accountId||!contactId||!externalId)bad('Invalid message event');
  if(i.webhookIds.includes(externalId))return {duplicate:true};
  const body=integrationText(p.message,4000),conversationId=`${channel}:${accountId}:${contactId}`;
  let c=i.conversations.find(x=>x.id===conversationId);
  if(!c){c={id:conversationId,channel,accountId,contactId,customerName:integrationText(p.customerName,120)||contactId,lastMessage:'',updatedAt:integrationNow(),orderIds:[],status:'open'};i.conversations.unshift(c)}
  if(body){c.lastMessage=body;c.updatedAt=integrationNow();i.messages.push({id:integrationKey(db,'MSG'),externalId,conversationId,direction:'in',text:body,at:integrationNow()})}
  if(integrationText(p.adId,100)&&!c.adId)c.adId=integrationText(p.adId,100);
  if(integrationText(p.referral,500)&&!c.referral)c.referral=integrationText(p.referral,500);
  i.webhookIds.push(externalId);if(i.webhookIds.length>10000)i.webhookIds.splice(0,2000);
  return {conversationId,received:true};
 }
 case 'inbox.outbound':{
  const c=i.conversations.find(x=>x.id===integrationText(p.conversationId))||bad('Conversation not found');
  const externalId=integrationText(p.externalId,200);if(!externalId)bad('External message ID required');
  if(i.messages.some(m=>m.externalId===externalId))return {duplicate:true};
  const body=integrationText(p.message,2000);if(!body)bad('Message required');
  const sent={id:integrationKey(db,'MSG'),conversationId:c.id,externalId,direction:'out' as const,text:body,at:integrationNow()};
  i.messages.push(sent);c.lastMessage=body;c.updatedAt=integrationNow();return sent;
 }
 case 'inbox.assign':{
  const c=i.conversations.find(x=>x.id===integrationText(p.conversationId))||bad('Conversation not found');
  c.moderatorId=integrationText(p.moderatorId,100)||undefined;return c;
 }
 case 'inbox.close':{
  const c=i.conversations.find(x=>x.id===integrationText(p.conversationId))||bad('Conversation not found');c.status=p.closed===false?'open':'closed';return c;
 }
 case 'inbox.linkOrder':{
  const c=i.conversations.find(x=>x.id===integrationText(p.conversationId))||bad('Conversation not found');const o=integrationOrder(db,integrationText(p.orderId));
  if(o.conversationId&&o.conversationId!==c.id)bad('Order is already linked to another conversation');
  o.conversationId=c.id;o.channel='inbox';o.source=c.channel;if(c.adId&&!o.adId)o.adId=c.adId;
  if(!c.orderIds.includes(o.id))c.orderIds.push(o.id);return {conversationId:c.id,orderId:o.id};
 }
 case 'sms.campaignCreate':{
  const kind=integrationText(p.kind),name=integrationText(p.name,120),message=integrationText(p.message,1200),value=integrationText(p.value,160);
  if(!['group','product','manual'].includes(kind)||!name||!message||!value)bad('Campaign requires audience, name and message');
  const start=integrationText(p.startsAt)||integrationNow();if(!Number.isFinite(Date.parse(start)))bad('Invalid campaign start date');
  const c={id:integrationKey(db,'CAMP'),name,kind:kind as 'group'|'product'|'manual',value,message,sendAfterDays:integrationNumber(p.sendAfterDays??0,0,365),repeatEveryDays:integrationNumber(p.repeatEveryDays??0,0,365),maxPerRecipient:integrationNumber(p.maxPerRecipient??1,1,100),startsAt:start,status:'draft' as const,createdAt:integrationNow()};i.campaigns.unshift(c);return c;
 }
 case 'sms.campaignStatus':{
  const c=i.campaigns.find(x=>x.id===integrationText(p.id))||bad('Campaign not found');if(!['draft','active','paused'].includes(integrationText(p.status)))bad('Invalid status');c.status=integrationText(p.status) as typeof c.status;return c;
 }
 case 'sms.optout':{
  const phone=integrationBdPhone(integrationText(p.phone,25));if(!i.smsOptOut.includes(phone))i.smsOptOut.push(phone);
  for(const d of i.smsDeliveries)if(d.phone===phone&&d.status==='queued')d.status='suppressed';return {phone};
 }
 case 'sms.plan':{
  const campaign=i.campaigns.find(x=>x.id===integrationText(p.campaignId))||bad('Campaign not found');if(campaign.status!=='active')bad('Campaign not active');
  const eligible=db.customers.filter(c=>c.consent&&!i.smsOptOut.includes(integrationBdPhone(c.phone))&&(
   campaign.kind==='group'?c.group===campaign.value:
   campaign.kind==='product'?db.orders.some(o=>o.customerId===c.id&&o.status==='delivered'&&o.lines.some(l=>l.itemId===campaign.value)):
   campaign.value.split(',').includes(c.id)));
  let added=0;for(const c of eligible){const phone=integrationBdPhone(c.phone);const prior=i.smsDeliveries.filter(d=>d.campaignId===campaign.id&&d.customerId===c.id);
   const accepted=prior.filter(d=>d.status==='accepted');
   const latest=accepted.at(-1);
   if(accepted.length>=campaign.maxPerRecipient||prior.some(d=>d.status==='sending'||d.status==='uncertain'))continue;
   // For product reminders, a repeat purchase postpones the next SMS.
   const purchases=campaign.kind==='product'?db.orders.filter(o=>o.customerId===c.id&&o.status==='delivered'&&o.lines.some(l=>l.itemId===campaign.value)).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)):[];
   const purchaseAt=purchases[0]?.updatedAt;
   const anchor=purchaseAt&&(!latest?.acceptedAt||purchaseAt>latest.acceptedAt)?purchaseAt:(latest?.acceptedAt||campaign.startsAt);
   const days=latest&&anchor===latest.acceptedAt?campaign.repeatEveryDays:campaign.sendAfterDays;
   if(latest&&!days&&anchor===latest.acceptedAt)continue;
   const due=new Date(Math.max(Date.parse(campaign.startsAt),Date.parse(anchor)+days*86400000)).toISOString();
   const pending=prior.find(d=>d.status==='queued');
   if(pending){pending.dueAt=due;continue}
   i.smsDeliveries.push({id:integrationKey(db,'SMS'),campaignId:campaign.id,customerId:c.id,phone,dueAt:due,status:'queued',attempts:0});added++;
  }return {eligible:eligible.length,scheduled:added};
 }
 case 'sms.claim':{
  const d=i.smsDeliveries.find(x=>x.id===integrationText(p.id))||bad('SMS not found');if(d.status!=='queued')bad('SMS not queued');if(Date.parse(d.dueAt)>Date.now())bad('SMS not due');
  if(i.smsOptOut.includes(d.phone)||!db.customers.find(c=>c.id===d.customerId)?.consent){d.status='suppressed';return d}
  d.status='sending';d.attempts++;return d;
 }
 case 'sms.outcome':{
  const d=i.smsDeliveries.find(x=>x.id===integrationText(p.id))||bad('SMS not found');if(d.status!=='sending')bad('SMS not being sent');
  const status=integrationText(p.status);if(!['accepted','failed','uncertain'].includes(status))bad('Invalid SMS outcome');d.status=status as typeof d.status;
  d.providerId=integrationText(p.providerId)||undefined;d.providerStatus=p.providerStatus===undefined?undefined:integrationNumber(p.providerStatus,0,10000);
  d.lastError=integrationText(p.error,300)||undefined;if(status==='accepted')d.acceptedAt=integrationNow();return d;
 }

 /** Claim the return request BEFORE contacting Steadfast. Prevent duplicate HTTP submissions. */
 case 'courier.returnBegin':{
  const o=integrationOrder(db,integrationText(p.orderId));
  if(o.status!=='courier')bad('Only an in-courier order can request courier cancellation');
  const parcel=i.parcels.find(x=>x.orderId===o.id&&x.provider==='steadfast');
  if(!parcel)throw new CommerceError('Active Steadfast consignment required');
  if(parcel.status==='delivered'||parcel.status==='returned')bad('Active Steadfast consignment required');
  const previous=i.courierReturns!.find(x=>x.orderId===o.id);
  // The API route must never call the provider if an atomic claim already exists.
  if(previous)return {...previous,alreadyExists:true};
  const reason=integrationText(p.reason,500);
  if(reason.length<8)bad('Please provide a cancellation reason (8+ characters)');
  const now=integrationNow();
  const req={id:integrationKey(db,'CRR'),orderId:o.id,parcelId:parcel.id,provider:'steadfast' as const,reason,status:'submitting' as const,createdAt:now,updatedAt:now};
  i.courierReturns!.push(req);return req;
 }
 case 'courier.returnOutcome':{
  const r=i.courierReturns!.find(x=>x.id===integrationText(p.id)) ?? bad('Courier return request not found');
  const status=integrationText(p.status);
  if(!['pending','uncertain','failed'].includes(status))bad('Invalid return submission state');
  // A submitted return stays locked. A timeout is uncertain and MUST NOT auto-retry.
  if(r.status!=='submitting')return r;
  if(status==='pending'&&!integrationText(p.providerRequestId,120))bad('Provider return request ID required');
  r.status=status as typeof r.status;
  r.providerRequestId=integrationText(p.providerRequestId,120)||undefined;
  r.providerStatus=integrationText(p.providerStatus,50)||undefined;
  r.lastError=integrationText(p.error,300)||undefined;
  r.updatedAt=integrationNow();return r;
 }
 case 'courier.returnFinalize':{
  const r=i.courierReturns!.find(x=>x.id===integrationText(p.id)) ?? bad('Courier return request not found');
  if(r.status!=='completed'||!r.providerRequestId)bad('Steadfast return must be confirmed completed first');
  const parcel=i.parcels.find(x=>x.id===r.parcelId);
  if(!parcel)throw new CommerceError('Not an undelivered returned parcel');
  if(parcel.status==='delivered')bad('Not an undelivered returned parcel');
  if(parcel.providerStatus?.startsWith('partial_delivered'))bad('Partial delivery needs item-level reconciliation; do not restock entire order');
  const o=integrationOrder(db,r.orderId);
  if(o.status==='returned')return {orderId:o.id,alreadyFinalized:true};
  if(!['courier','delivered'].includes(o.status)||!o.stockCommitted)bad('Only committed dispatched orders can be finalized');
  // A zero-refund return is only safe when no money has been collected.
  // Paid/settled COD requires a separate explicit accounting reconciliation.
  if(o.paid>0||(db.finance?.collections||[]).some(x=>x.orderId===o.id)||(db.finance?.courierSettlements||[]).some(x=>x.orderId===o.id)||(i.payments||[]).some(x=>x.orderId===o.id&&['paid','review'].includes(x.status)))bad('Financial reconciliation required before courier return finalization');
  if(p.physicallyReceived!==true)bad('Merchant must confirm physical receipt');
  const restock=p.restock===true;
  const items=o.lines.map(line=>({itemId:line.itemId,quantity:line.quantity,restock}));
  const saved=doCommand(db,{type:'order.return',payload:{id:o.id,items,refund:0,reason:'Steadfast courier return received and inspected'}});
  parcel.status='returned';parcel.lastCheckedAt=integrationNow();
  db.orderEvents??=[];db.orderEvents.push({id:integrationKey(db,'OE'),orderId:o.id,kind:'courier_return_received',at:integrationNow(),note:restock?'Returned goods restocked after inspection':'Returned goods received; not restocked'});
  return saved;
 }
 case 'courier.returnStatus':{
  const r=i.courierReturns!.find(x=>x.id===integrationText(p.id)) ?? bad('Courier return request not found');
  if(!r.providerRequestId)bad('Confirmed courier return request required');
  const status=integrationText(p.status);
  if(!['pending','approved','processing','completed','cancelled'].includes(status))bad('Invalid Steadfast return status');
  // Status reporting is separate from inventory/finance; no implicit restocking.
  if(r.status==='completed'&&status!=='completed')return r;
  if(r.status==='cancelled'&&status!=='cancelled')return r;
  r.status=status as typeof r.status;r.providerStatus=status;r.updatedAt=integrationNow();return r;
 }
 case 'courier.bookingBegin':{
  const o=integrationOrder(db,integrationText(p.orderId));
  if(o.status!=='packing')bad('Order must be packing before API booking');
  if(i.parcels.some(x=>x.orderId===o.id))bad('Consignment already exists');
  if(i.bookingAttempts!.some(x=>x.orderId===o.id&&x.state!=='cleared'))bad('Existing booking attempt must be reconciled first');
  const provider=integrationText(p.provider) as 'steadfast'|'pathao'|'redx'|'carrybee';
  if(!['steadfast','pathao','redx','carrybee'].includes(provider))bad('Invalid courier');
  const attempt={orderId:o.id,provider,state:'calling' as const,startedAt:integrationNow()};
  i.bookingAttempts!.push(attempt);return attempt;
 }
 case 'courier.bookingRelease':{
  const id=integrationText(p.orderId);const attempt=i.bookingAttempts!.findLast(x=>x.orderId===id&&x.state!=='cleared')||bad('No booking attempt to reconcile');
  if(i.parcels.some(x=>x.orderId===id))bad('Consignment exists; cannot release booking guard');
  if(attempt.state!=='uncertain'&&attempt.state!=='failed')bad('Only unresolved attempts can be released');
  const reason=integrationText(p.reason,400);
  if(p.verifiedNotCreated!==true||reason.length<12)bad('Explicit provider verification and explanation required');
  attempt.state='cleared';attempt.verifiedReason=reason;return attempt;
 }
 case 'courier.bookingOutcome':{
  const attempt=i.bookingAttempts!.findLast(x=>x.orderId===integrationText(p.orderId)&&x.state!=='cleared')||bad('Booking attempt not found');
  const state=integrationText(p.state);
  if(!['uncertain','failed','confirmed'].includes(state))bad('Invalid booking outcome');
  attempt.state=state as typeof attempt.state;attempt.lastError=integrationText(p.error,300)||undefined;
  return attempt;
 }
 case 'courier.confirmBooking':{
  // One atomic transaction: record provider confirmation, dispatch and deduct
  // reserved inventory exactly once. Replays return the existing parcel.
  const o=integrationOrder(db,integrationText(p.orderId));
  const existing=i.parcels.find(x=>x.orderId===o.id);if(existing)return existing;
  if(o.status!=='packing'||!o.stockReserved||o.stockCommitted)bad('Packing order with reserved stock required');
  const attempt=i.bookingAttempts!.findLast(x=>x.orderId===o.id&&x.state!=='cleared');
  if (!attempt) { throw new CommerceError('Steadfast booking attempt required'); }
   if (attempt.provider !== 'steadfast' || !['calling','uncertain'].includes(attempt.state)) {
    throw new CommerceError('Steadfast booking attempt required');
   }
  const externalId=integrationText(p.externalId,120);if(!externalId)bad('Verified consignment ID required');
  const parcel={id:integrationKey(db,'PAR'),orderId:o.id,provider:'steadfast' as const,externalId,tracking:integrationText(p.tracking,120),status:'submitted' as const,submittedAt:integrationNow(),providerStatus:'in_review',events:[]};
  i.parcels.unshift(parcel);commitStock(db,o);o.courier='steadfast';o.status='courier';o.updatedAt=today();
  attempt.state='confirmed';
  return parcel;
 }
 case 'courier.steadfastWebhook':{
  const key=integrationText(p.idempotencyKey,200);if(!key)bad('Webhook idempotency key required');
  const eventKey='steadfast:'+key;
  if(i.webhookIds.includes(eventKey))return {duplicate:true};
  const type=integrationText(p.notificationType,80),invoice=integrationText(p.invoice,100),consignmentId=integrationText(p.consignmentId,100);
  if(!/^[a-z_]+$/.test(type))bad('Invalid Steadfast notification type');
  const parcel=i.parcels.find(x=>x.provider==='steadfast'&&(consignmentId&&x.externalId===consignmentId));
  if(['delivery_status','tracking_update','consignment_update'].includes(type)){
   if (!parcel) { throw new CommerceError('Unknown consignment; manual reconciliation required'); }
   if(invoice&&invoice!==parcel.orderId)bad('Steadfast invoice mismatch');
   const o=integrationOrder(db,parcel.orderId);
   const when=integrationText(p.updatedAt,35);
   // Ignore stale events; store them for diagnosis but never roll status back.
   const eventTime=/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(when)?Date.parse(when.replace(' ','T')+'+06:00'):Date.parse(when);
   const newest=parcel.lastProviderEventAt?Date.parse(parcel.lastProviderEventAt):0;
   const stale=Number.isFinite(eventTime)&&eventTime<newest;
   const status=integrationText(p.status,60);
   if(type==='consignment_update'&&!stale){
    if(p.codAmount!==undefined){const v=integrationNumber(p.codAmount,0,100000000);parcel.reportedCod=v;parcel.codMismatch=v!==o.cod;}
    if(p.deliveryCharge!==undefined)parcel.reportedDeliveryCharge=integrationNumber(p.deliveryCharge,0,100000000);
   }
   if(type==='delivery_status'&&!stale){
    const valid=['pending','in_review','hold','delivered_approval_pending','partial_delivered_approval_pending','cancelled_approval_pending','unknown_approval_pending','delivered','partial_delivered','cancelled','exceptional','unknown'];
    if(!valid.includes(status))bad('Unknown Steadfast delivery status');
    parcel.providerStatus=status;
    if(status==='delivered'){
     parcel.status='delivered';if(o.status==='courier'){o.status='delivered';o.updatedAt=today();}
    }else if(status==='cancelled'&&o.status!=='delivered'){parcel.status='returned';/* Do not auto-restock: goods may still be in transit. */}
    else if(status==='partial_delivered'||status==='exceptional'){parcel.status='unknown';}
    else if(!['delivered','returned'].includes(parcel.status))parcel.status='in_transit';
    if(p.codAmount!==undefined){const v=integrationNumber(p.codAmount,0,100000000);parcel.reportedCod=v;parcel.codMismatch=v!==o.cod;}
    if(p.deliveryCharge!==undefined)parcel.reportedDeliveryCharge=integrationNumber(p.deliveryCharge,0,100000000);
   }
   if(Number.isFinite(eventTime)&&!stale)parcel.lastProviderEventAt=new Date(eventTime).toISOString();
   parcel.lastCheckedAt=integrationNow();parcel.events??=[];
   parcel.events.push({key:eventKey,type,status,at:integrationNow(),stale,trackingMessage:integrationText(p.trackingMessage,400)});
   if(parcel.events.length>200)parcel.events.splice(0,parcel.events.length-200);
  }
  i.webhookIds.push(eventKey);if(i.webhookIds.length>10000)i.webhookIds.splice(0,2000);
  return {received:true,type};
 }
 case 'courier.booked':{
  const o=integrationOrder(db,integrationText(p.orderId));if(o.status!=='packing'&&o.status!=='courier')bad('Packing/courier order required');
  const provider=integrationText(p.provider) as 'pathao'|'steadfast'|'redx'|'carrybee';if(!['pathao','steadfast','redx','carrybee'].includes(provider))bad('Invalid courier');
  const existing=i.parcels.find(x=>x.orderId===o.id);if(existing)return existing;
  const externalId=integrationText(p.externalId,120);if(!externalId)bad('Missing courier confirmation');
  const s={id:integrationKey(db,'PAR'),orderId:o.id,provider,externalId,tracking:integrationText(p.tracking,120),status:'submitted' as const,submittedAt:integrationNow()};i.parcels.unshift(s);return s;
 }
 case 'courier.track':{
  const s=i.parcels.find(x=>x.id===integrationText(p.id))||bad('Parcel not found');const status=integrationText(p.status);
  if(!['submitted','in_transit','delivered','returned','unknown'].includes(status))bad('Invalid courier status');s.status=status as typeof s.status;s.lastCheckedAt=integrationNow();return s;
 }
 case 'payment.pending':{
  const o=integrationOrder(db,integrationText(p.orderId)),amount=integrationNumber(p.amount,100,1000000000);if(o.status==='cancelled'||o.status==='returned')bad('Payment disallowed');
  const existing=i.payments.find(x=>x.orderId===o.id&&x.status==='pending');if(existing)return existing;
  const received=(db.finance?.collections||[]).filter(x=>x.orderId===o.id).reduce((a,x)=>a+x.amount,0)+o.paid;
  if(amount>o.total-received)bad('Payment exceeds order balance');
  const r={id:integrationKey(db,'PAY'),orderId:o.id,amount,gateway:'sslcommerz' as const,status:'pending' as const,createdAt:integrationNow()};i.payments.push(r);return r;
 }
 case 'payment.validated':{
  const a=i.payments.find(x=>x.id===integrationText(p.id))||bad('Payment attempt not found');if(a.status==='paid')return a;if(a.status!=='pending')bad('Payment not pending');
  if(integrationText(p.valId,120)==='')bad('Missing validation reference');
  if(i.payments.some(x=>x.externalValidationId===integrationText(p.valId,120)&&x.id!==a.id))bad('Validation already used');
  a.status='paid';a.externalValidationId=integrationText(p.valId,120);a.bankTranId=integrationText(p.bankTranId,120)||undefined;a.lastCheckedAt=integrationNow();
  // Financial collection is written in same atomic transaction, not as a second API operation.
  if(!db.finance)db.finance={collections:[],expenses:[],courierCharges:[],courierSettlements:[],supplierBills:[],supplierPayments:[],refundPayments:[]};
  db.finance.collections.push({id:integrationKey(db,'COL'),orderId:a.orderId,amount:a.amount,method:'sslcommerz',at:integrationNow(),memo:`Verified gateway transaction ${a.id}`});return a;
 }
 case 'payment.refundRequested':{
  const ret=db.returns.find(x=>x.id===integrationText(p.returnId))||bad('Return not found');
  const pay=i.payments.find(x=>x.id===integrationText(p.paymentId)&&x.status==='paid'&&x.orderId===ret.orderId)||bad('Verified payment not found for return');
  const existing=i.refundRequests.find(x=>x.returnId===ret.id);if(existing)return existing;
  const amount=integrationNumber(p.amount,1,Math.min(ret.refund,pay.amount));
  const providerRefundId=integrationText(p.providerRefundId,120);if(!providerRefundId)bad('Missing refund reference');
  const r={id:integrationKey(db,'RREQ'),returnId:ret.id,paymentId:pay.id,amount,providerRefundId,status:'requested' as const,createdAt:integrationNow()};i.refundRequests.push(r);return r;
 }
 case 'payment.review':{
  const a=i.payments.find(x=>x.id===integrationText(p.id))||bad('Payment attempt not found');if(a.status==='paid')return a;a.status='review';a.lastCheckedAt=integrationNow();return a;
 }
case 'meta.conversionQueue': {
  const o = integrationOrder(db, integrationText(p.orderId));

  // Reuse the original conversion for deduplication and retries.
  const existing = i.conversions.find(c => c.orderId === o.id);
  if (existing) return existing;

  // Stable across retries and reloads; no Node.js crypto required.
  const eventId = `zymerce_purchase_${o.id}`;

  const c = {
    id: integrationKey(db, 'CVT'),
    orderId: o.id,
    eventId,
    status: 'queued' as const,
    attempts: 0,
    createdAt: integrationNow()
  };

  i.conversions.push(c);
  return c;
}
 case 'meta.conversionStatus':{
  const c=i.conversions.find(x=>x.id===integrationText(p.id))||bad('Conversion not found');if(c.status==='sent')return c;
  const status=integrationText(p.status);if(!['sending','sent','failed','uncertain'].includes(status))bad('Invalid conversion status');c.status=status as typeof c.status;c.attempts++;c.lastError=integrationText(p.error)||undefined;return c;
 }
 default:bad('Unsupported integration command');
 }
}
