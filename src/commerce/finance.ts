import type {CommerceDB,OrderRecord} from './model';
import {CommerceError} from './engine';

/** All amounts are integer poisha. Finance data is in the SAME atomic JSON document as orders. */
export type Collection={id:string;orderId:string;amount:number;method:'cash'|'bank'|'bkash'|'nagad'|'sslcommerz'|'other';at:string;memo:string};
export type Expense={id:string;category:string;amount:number;date:string;description:string;orderId?:string};
export type CourierCharge={id:string;orderId:string;deliveryFee:number;returnFee:number;otherFee:number;at:string;note:string};
export type CourierSettlement={id:string;orderId:string;amount:number;method:string;reference:string;at:string};
export type SupplierBill={id:string;supplier:string;amount:number;description:string;at:string};
export type SupplierPayment={id:string;billId:string;amount:number;method:string;at:string};
export type RefundPayment={id:string;returnId:string;orderId:string;amount:number;method:string;at:string};
/** One immutable, fully settled manual cancellation/return ledger entry. Amounts in poisha.
 * Customer credit is a LIABILITY, not earned sales or a cash refund.
 * Refund is an offline payout confirmed by the operator; no external gateway call is made. */
export type OrderClosure={id:string;orderId:string;kind:'cancelled'|'returned';advancePaid:number;deliveryCost:number;extraCost:number;refund:number;recoveredCharges:number;customerCredit:number;restock:boolean;at:string};
/** Standalone cash movements, never sales/expenses. Correction movements remain
 * an explicitly unreconciled equity/suspense item until a complete ledger exists. */
export type CashAdjustment={id:string;direction:'add'|'minus';kind:'owner_capital'|'owner_withdrawal'|'correction';amount:number;reason:string;operator:string;at:string};
export type FixedAsset={id:string;name:string;category:string;purchasedOn:string;cost:number;residual:number;lifeMonths:number;note:string;at:string;disposedOn?:string};
export type FinanceState={expenseCategories?:string[];cashAdjustments?:CashAdjustment[];fixedAssets?:FixedAsset[];collections:Collection[];expenses:Expense[];courierCharges:CourierCharge[];courierSettlements:CourierSettlement[];supplierBills:SupplierBill[];supplierPayments:SupplierPayment[];refundPayments:RefundPayment[];orderClosures?:OrderClosure[]};
export function ensureFinance(db:CommerceDB):FinanceState {
 if(!db.finance)db.finance={collections:[],expenses:[],courierCharges:[],courierSettlements:[],supplierBills:[],supplierPayments:[],refundPayments:[]};
 db.finance.refundPayments??=[];db.finance.orderClosures??=[];db.finance.expenseCategories??=[];db.finance.cashAdjustments??=[];db.finance.fixedAssets??=[];return db.finance;
}
const bad=(message:string):never=>{throw new CommerceError(message)};
const id=(db:CommerceDB,prefix:string)=>`${prefix}-${++db.sequence}`;
const str=(v:unknown,max=200)=>typeof v==='string'?v.trim().slice(0,max):'';
const money=(v:unknown,allowZero=false)=>{const n=Number(v);if(!Number.isSafeInteger(n)||n<0||(!allowZero&&n===0)||n>1_000_000_000_00)bad('Amount must be a positive integer in poisha');return n};
const order=(db:CommerceDB,orderId:string)=>db.orders.find(o=>o.id===orderId)||bad('Order not found');
const sum=(items:{amount:number}[])=>items.reduce((a,b)=>a+b.amount,0);
const date=()=>new Date().toISOString();
const deliveries=(db:CommerceDB,o:OrderRecord)=>o.status==='delivered'||(o.status==='returned'&&db.returns.some(r=>r.orderId===o.id&&r.wasDelivered===true));
export function orderRefundAmount(db:CommerceDB,id:string){return db.returns.filter(r=>r.orderId===id).reduce((a,r)=>a+r.refund,0)+(db.finance?.orderClosures||[]).filter(r=>r.orderId===id).reduce((a,r)=>a+r.refund,0)}
export function customerCollected(db:CommerceDB,o:OrderRecord){const f=ensureFinance(db);return o.paid+sum(f.collections.filter(x=>x.orderId===o.id))}
export function courierNetDue(db:CommerceDB,o:OrderRecord){if(!deliveries(db,o)||!o.courier||db.finance?.orderClosures?.some(x=>x.orderId===o.id&&x.kind==='returned'))return 0;const f=ensureFinance(db);const charges=f.courierCharges.filter(x=>x.orderId===o.id).reduce((a,x)=>a+x.deliveryFee+x.returnFee+x.otherFee,0);const deposited=sum(f.courierSettlements.filter(x=>x.orderId===o.id));return Math.max(0,o.cod-orderRefundAmount(db,o.id)-charges-deposited)}
/**
 * Processing financial commands requires no external HTTP calls. The enclosing commerce
 * storage transaction clones the whole document, checks invariants and atomically renames.
 */
export function financeCommand(db:CommerceDB,type:string,p:Record<string,unknown>):unknown {
 const f=ensureFinance(db),at=date();
 switch(type){
 case 'finance.collection':{
   const o=order(db,str(p.orderId));if(o.status==='cancelled'||o.status==='returned')bad('Cannot collect on a closed order');
   const amount = money(p.amount);
const remaining = o.total
  - customerCollected(db, o)
  - orderRefundAmount(db, o.id);
   
   if(amount>remaining)bad('Collection exceeds outstanding customer balance');
   const method=str(p.method) as Collection['method'];if(!['cash','bank','bkash','nagad','sslcommerz','other'].includes(method))bad('Invalid collection method');
   const r:Collection={id:id(db,'COL'),orderId:o.id,amount,method,at,memo:str(p.memo)};f.collections.unshift(r);return r;
 }
 case 'finance.expenseCategory':{
   const name=str(p.name,80);if(!name)bad('Expense category name required');
   const existing=['advertising','packaging','rent','salary','utilities','other',...(f.expenseCategories||[]),...f.expenses.map(e=>e.category)];
   if(existing.some(x=>x.toLowerCase()===name.toLowerCase()))bad('Duplicate expense category');
   f.expenseCategories!.push(name);return {name};
 }
 case 'finance.expense':{
   const category=str(p.category,80);const all=['advertising','packaging','rent','salary','utilities','other',...(f.expenseCategories||[]),...f.expenses.map(e=>e.category)];
   if(!all.includes(category))bad('Invalid expense category');
   const orderId=str(p.orderId)||undefined;if(orderId)order(db,orderId);
   const r:Expense={id:id(db,'EXP'),category,amount:money(p.amount),date:at,description:str(p.description,500),orderId};f.expenses.unshift(r);return r;
 }
 case 'finance.cashAdjustment':{
   const direction=str(p.direction),kind=str(p.kind),reason=str(p.reason,300);
   if(direction!=='add'&&direction!=='minus')bad('Invalid cash direction');
   if(!['owner_capital','owner_withdrawal','correction'].includes(kind))bad('Invalid adjustment type');
   if(kind==='owner_capital'&&direction!=='add'||kind==='owner_withdrawal'&&direction!=='minus')bad('Direction and reason type mismatch');
   if(reason.length<5)bad('Adjustment reason must be at least 5 characters');
   // p.operator is never trusted. Actor identity requires server auth integration;
   // label is explicitly 'unattributed' until that source is connected.
   const r:CashAdjustment={id:id(db,'CADJ'),direction:direction as CashAdjustment['direction'],kind:kind as CashAdjustment['kind'],amount:money(p.amount),reason,operator:['owner','local-demo'].includes(str(p.operator))?str(p.operator):'unattributed',at};
   f.cashAdjustments!.unshift(r);return r;
 }
 case 'finance.assetCreate':{
   const name=str(p.name,120),category=str(p.category,80)||'Other',purchasedOn=str(p.purchasedOn,10),note=str(p.note,300);
   if(!name)bad('Asset name required');
   if(!/^\d{4}-\d{2}-\d{2}$/.test(purchasedOn)||!Number.isFinite(Date.parse(purchasedOn))||new Date(purchasedOn).toISOString().slice(0,10)!==purchasedOn||purchasedOn>at.slice(0,10))bad('Valid past purchase date required');
   const cost=money(p.cost),residual=money(p.residual??0,true),lifeMonths=Number(p.lifeMonths);
   if(residual>cost)bad('Residual value exceeds cost');
   if(!Number.isSafeInteger(lifeMonths)||lifeMonths<1||lifeMonths>1200)bad('Useful life must be 1 to 1200 months');
   const r:FixedAsset={id:id(db,'ASSET'),name,category,purchasedOn,cost,residual,lifeMonths,note,at};
   f.fixedAssets!.unshift(r);return r;
 }
 case 'courier.charge':{
   const o=order(db,str(p.orderId));if(!o.courier||!['courier','delivered','returned'].includes(o.status))bad('Courier order required');
   if(f.courierCharges.some(c=>c.orderId===o.id))bad('Courier charges already recorded; adjustments require a separate future workflow');
   const deliveryFee=money(p.deliveryFee??0,true),returnFee=money(p.returnFee??0,true),otherFee=money(p.otherFee??0,true);
   if(deliveryFee+returnFee+otherFee>o.cod)bad('Charges exceed COD; requires separate payable workflow');
   const r:CourierCharge={id:id(db,'FEE'),orderId:o.id,deliveryFee,returnFee,otherFee,at,note:str(p.note)};f.courierCharges.unshift(r);return r;
 }
 case 'courier.settle':{
   const o=order(db,str(p.orderId));if(!deliveries(db,o)||!o.courier)bad('Order must be delivered before COD settlement');
   const amount=money(p.amount);if(amount>courierNetDue(db,o))bad('Settlement exceeds courier outstanding');
   const reference=str(p.reference);if(reference&&f.courierSettlements.some(x=>x.reference===reference&&x.orderId===o.id))bad('Duplicate settlement reference');
   const r:CourierSettlement={id:id(db,'SET'),orderId:o.id,amount,method:str(p.method)||'bank',reference,at};f.courierSettlements.unshift(r);return r;
 }
 case 'supplier.bill':{
   const supplier=str(p.supplier);if(!supplier)bad('Supplier required');const r:SupplierBill={id:id(db,'BILL'),supplier,amount:money(p.amount),description:str(p.description),at};f.supplierBills.unshift(r);return r;
 }
 case 'supplier.payment':{
   const bill=f.supplierBills.find(x=>x.id===str(p.billId))||bad('Supplier bill not found');const amount=money(p.amount);const prior=sum(f.supplierPayments.filter(x=>x.billId===bill.id));if(amount>bill.amount-prior)bad('Supplier payment exceeds remaining payable');
   const r:SupplierPayment={id:id(db,'SPAY'),billId:bill.id,amount,method:str(p.method)||'bank',at};f.supplierPayments.unshift(r);return r;
 }
 case 'finance.refundPaid':{
   const ret=db.returns.find(r=>r.id===str(p.returnId))||bad('Return not found');const amount=money(p.amount);const prior=sum(f.refundPayments.filter(r=>r.returnId===ret.id));if(amount>ret.refund-prior)bad('Refund payment exceeds refund authorized');
   const r:RefundPayment={id:id(db,'RFP'),returnId:ret.id,orderId:ret.orderId,amount,method:str(p.method)||'cash',at};f.refundPayments.unshift(r);return r;
 }
 default:return undefined;
 }
}
export type FinancialSummary={grossOrders:number;recognizedSales:number;returnedValue:number;productCost:number;grossContribution:number;advertising:number;packaging:number;otherExpense:number;courierCosts:number;estimatedContribution:number;customerOutstanding:number;courierOutstanding:number;supplierOutstanding:number;cashCollections:number;refundLiability:number;deliveredOrders:number;sourceOrders:number;closureChargeRecovery:number;closureExpenses:number;customerCreditLiability:number};
/** Recognition rule for M3: only delivered/POS orders contribute to earned sales. Unsettled COD is a receivable, NOT cash. */
export function financialSummary(db:CommerceDB):FinancialSummary{
 const f=ensureFinance(db);let recognizedSales=0,returnedValue=0,productCost=0,courierOutstanding=0,customerOutstanding=0,deliveredOrders=0;
 for(const o of db.orders){
  if (o.status !== 'cancelled' && o.status !== 'returned' && !o.courier) {
  customerOutstanding += Math.max(
    0,
    o.total - customerCollected(db, o) - orderRefundAmount(db, o.id)
  );
}
  
  courierOutstanding+=courierNetDue(db,o);
  // A fully returned order is not an earned product sale. Non-restocked goods
  // are inventory losses even when the parcel was never delivered to the customer.
  const closedReturn=f.orderClosures?.some(x=>x.orderId===o.id&&x.kind==='returned');
  if(closedReturn){for(const l of o.lines){const returned=db.returns.filter(r=>r.orderId===o.id).flatMap(r=>r.items).filter(it=>it.itemId===l.itemId&&it.restock).reduce((a,it)=>a+it.quantity,0);productCost+=Math.max(0,l.quantity-returned)*l.unitCost;}continue;}
  if(!deliveries(db,o))continue;deliveredOrders++;
  const ret=db.returns.filter(r=>r.orderId===o.id);const returnedQty=new Map<string,number>();
  for(const r of ret)for(const item of r.items)if(item.restock)returnedQty.set(item.itemId,(returnedQty.get(item.itemId)||0)+item.quantity);
  returnedValue+=ret.reduce((a,r)=>a+r.refund,0);
  recognizedSales+=o.total-ret.reduce((a,r)=>a+r.refund,0);
  for(const l of o.lines)productCost+=Math.max(0,l.quantity-(returnedQty.get(l.itemId)||0))*l.unitCost;
 }
 const advertising=f.expenses.filter(x=>x.category==='advertising').reduce((a,x)=>a+x.amount,0);
 const packaging=f.expenses.filter(x=>x.category==='packaging').reduce((a,x)=>a+x.amount,0);
 const otherExpense=f.expenses.filter(x=>!['advertising','packaging'].includes(x.category)).reduce((a,x)=>a+x.amount,0);
 const courierCosts=f.courierCharges.reduce((a,x)=>a+x.deliveryFee+x.returnFee+x.otherFee,0);
 const closures=f.orderClosures||[];
 const closureChargeRecovery=closures.reduce((a,x)=>a+x.recoveredCharges,0);
 const closureExpenses=closures.reduce((a,x)=>a+x.deliveryCost+x.extraCost,0);
 const customerCreditLiability=closures.reduce((a,x)=>a+x.customerCredit,0);
 const grossContribution=recognizedSales+closureChargeRecovery-productCost;
 // Cancelled/returned advances were still actual cash receipts. Do not erase them.
 const cashCollections=db.orders.reduce((a,o)=>a+o.paid,0)+sum(f.collections)+sum(f.courierSettlements)-sum(f.refundPayments)-closures.reduce((a,x)=>a+x.refund,0);
 const refundLiability=db.returns.reduce((a,r)=>a+r.refund,0)-sum(f.refundPayments);
 const supplierOutstanding=f.supplierBills.reduce((a,b)=>a+b.amount,0)-sum(f.supplierPayments);
 return {grossOrders:db.orders.reduce((a,o)=>a+(o.status==='cancelled'?0:o.total),0),recognizedSales,returnedValue,productCost,grossContribution,advertising,packaging,otherExpense,courierCosts,estimatedContribution:grossContribution-advertising-packaging-otherExpense-courierCosts-closureExpenses,closureChargeRecovery,closureExpenses,customerCreditLiability,customerOutstanding,courierOutstanding,supplierOutstanding,cashCollections,refundLiability,deliveredOrders,sourceOrders:db.orders.length};
}

/** Reporting limitations: no historical opening balances or full double-entry journals.
 * Never present tracked movements as certified available cash or a balanced statement. */
export function fixedAssetValue(a:FixedAsset,asOf=new Date().toISOString().slice(0,10)){
 const year=(d:string)=>Number(d.slice(0,4))*12+Number(d.slice(5,7))-1;
 const elapsed=asOf<a.purchasedOn?0:Math.max(0,year(asOf)-year(a.purchasedOn));
 const months=Math.min(a.lifeMonths,elapsed);
 const depreciation=Math.floor((a.cost-a.residual)*months/a.lifeMonths);
 return {depreciation,bookValue:a.cost-depreciation};
}
export function accountingSnapshot(db:CommerceDB,asOf=new Date().toISOString().slice(0,10)){
 const f=ensureFinance(db),s=financialSummary(db);
 const stockAtCost=db.products.reduce((n,p)=>n+Math.max(0,p.onHand)*p.cost,0);
 const assets=f.fixedAssets!.filter(a=>!a.disposedOn||a.disposedOn>asOf);
 const fixedAssetCost=assets.reduce((n,a)=>n+a.cost,0);
 const accumulatedDepreciation=assets.reduce((n,a)=>n+fixedAssetValue(a,asOf).depreciation,0);
 const fixedAssetBookValue=fixedAssetCost-accumulatedDepreciation;
 const capital=f.cashAdjustments!.filter(x=>x.kind==='owner_capital').reduce((n,x)=>n+x.amount,0);
 const drawings=f.cashAdjustments!.filter(x=>x.kind==='owner_withdrawal').reduce((n,x)=>n+x.amount,0);
 const corrections=f.cashAdjustments!.filter(x=>x.kind==='correction').reduce((n,x)=>n+(x.direction==='add'?x.amount:-x.amount),0);
 const cashMovements=f.cashAdjustments!.reduce((n,x)=>n+(x.direction==='add'?x.amount:-x.amount),0);
 const expensePaid=sum(f.expenses); // Existing expenses don't specify payment method or paid status: illustrative only.
 const supplierPaid=sum(f.supplierPayments);
 const trackedNetCashMovement=s.cashCollections-expensePaid-supplierPaid+cashMovements;
 const knownReceivables=s.customerOutstanding+s.courierOutstanding;
 const knownLiabilities=s.supplierOutstanding+s.refundLiability+s.customerCreditLiability;
 const knownAssetSubtotal=stockAtCost+fixedAssetBookValue+knownReceivables;
 const estimateAfterDepreciation=s.estimatedContribution-accumulatedDepreciation;
 return {stockAtCost,fixedAssetCost,accumulatedDepreciation,fixedAssetBookValue,knownReceivables,knownLiabilities,knownAssetSubtotal,
  capital,drawings,corrections,cashMovements,trackedNetCashMovement,expensePaid,supplierPaid,
  estimateAfterDepreciation,estimatedContribution:s.estimatedContribution,assetCount:assets.length,
  // This is only a reconciliation indicator, not an inferred opening equity account.
  missingOpeningBalances:true as const};
}
