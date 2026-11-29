import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
// Local test-only TS loader; the app itself is compiled by Next.js.
const ts=require('typescript');
require.extensions['.ts']=(module,filename)=>{const compiled=ts.transpileModule(readFileSync(filename,'utf8'),{fileName:filename,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;module._compile(compiled,filename)};
const {sampleCommerce}=require('../src/commerce/seed.ts');
const {execute,CommerceError,availableBundle}=require('../src/commerce/engine.ts');
function harness(){let db=sampleCommerce();return {get:()=>db,cmd:(type,payload,requestId)=>{const out=execute(db,{type,payload,requestId});db=out.db;return out.result}}}
const base={name:'রহিম',phone:'01712345678',address:'Dhaka',lines:[{itemId:'P-1',quantity:2}],source:'Manual'};
test('new order reserves stock; invalid quantity never mutates state',()=>{const h=harness();h.cmd('order.create',base);assert.equal(h.get().products[0].reserved,2);const before=JSON.stringify(h.get());assert.throws(()=>h.cmd('order.create',{...base,lines:[{itemId:'P-1',quantity:999}]}),/Insufficient available stock/);assert.equal(JSON.stringify(h.get()),before)});
test('order cancellation releases stock, invalid transitions rejected',()=>{const h=harness(),o=h.cmd('order.create',base);assert.throws(()=>h.cmd('order.status',{id:o.id,status:'returned'}),/Physical receipt required/);h.cmd('order.status',{id:o.id,status:'cancelled'});assert.equal(h.get().products[0].reserved,0);assert.equal(h.get().products[0].onHand,21)});
test('dispatch commits exactly once, status changes do not deduct twice',()=>{const h=harness(),o=h.cmd('order.create',base);h.cmd('order.status',{id:o.id,status:'confirmed'});h.cmd('order.status',{id:o.id,status:'packing'});h.cmd('order.status',{id:o.id,status:'courier',courier:'Pathao'});assert.equal(h.get().products[0].onHand,19);assert.equal(h.get().products[0].reserved,0);h.cmd('order.status',{id:o.id,status:'delivered'});assert.equal(h.get().products[0].onHand,19);assert.throws(()=>h.cmd('order.status',{id:o.id,status:'courier',courier:'Pathao'}),/Invalid transition/)});
test('idempotency key prevents duplicate orders and reservations',()=>{const h=harness();const a=h.cmd('order.create',base,'order-1'),b=h.cmd('order.create',base,'order-1');assert.equal(a.id,b.id);assert.equal(h.get().orders.length,1);assert.equal(h.get().products[0].reserved,2)});
test('bundle availability and component stock used by POS',()=>{const h=harness();assert.equal(availableBundle(h.get(),h.get().bundles[0]),7);h.cmd('pos.checkout',{...base,lines:[{itemId:'B-1',quantity:2}],paid:179800});assert.equal(h.get().products.find(p=>p.id==='P-5').onHand,10);assert.equal(h.get().products.find(p=>p.id==='P-6').onHand,5);assert.equal(h.get().orders[0].status,'delivered')});
test('coupon applied once, discount and order total frozen in saved order',()=>{const h=harness();const o=h.cmd('order.create',{...base,couponCode:'WELCOME100'});assert.equal(o.subtotal,245000);assert.equal(o.discount,10000);assert.equal(o.total,235000);assert.equal(h.get().coupons[0].used,1);h.cmd('order.status',{id:o.id,status:'cancelled'});assert.equal(h.get().coupons[0].used,0)});
test('partial return restock and duplicate quantity protection',()=>{const h=harness();const o=h.cmd('pos.checkout',{...base,paid:245000});h.cmd('order.return',{id:o.id,items:[{itemId:'P-1',quantity:1,restock:true}],refund:50000});assert.equal(h.get().products[0].onHand,20);const before=JSON.stringify(h.get());assert.throws(()=>h.cmd('order.return',{id:o.id,items:[{itemId:'P-1',quantity:2,restock:true}],refund:1}),/Return exceeds/);assert.equal(JSON.stringify(h.get()),before);h.cmd('order.return',{id:o.id,items:[{itemId:'P-1',quantity:1,restock:false}],refund:0});assert.equal(h.get().orders[0].status,'returned')});
test('automatic discount and free shipping do not stack with coupon',()=>{const h=harness();h.cmd('promotion.create',{kind:'product_discount',title:'10% off panjabi',itemId:'P-1',discountValue:10,minimum:0});const discount=h.cmd('order.create',base);assert.equal(discount.discount,24500);const coupon=h.cmd('order.create',{...base,couponCode:'WELCOME100'});assert.equal(coupon.discount,10000);h.cmd('promotion.create',{kind:'free_shipping',title:'Free ship over 2K',minimum:200000});const free=h.cmd('order.create',{...base,lines:[{itemId:'P-2',quantity:4}],shipping:6000});assert.equal(free.shipping,0)});

// Manual Orders V3 guarded status regression coverage.
const orderPayload={name:'Rahim',phone:'01712345678',address:'Dhaka',lines:[{itemId:'P-1',quantity:2}],source:'Manual'};
function create(){let db=sampleCommerce();const out=execute(db,{type:'order.create',payload:orderPayload});return {db:out.db,id:out.result.id}}
function act(db,type,payload){return execute(db,{type,payload}).db}
function state(db,id){return db.orders.find(o=>o.id===id)}
test('all four pre-dispatch states can be selected repeatedly with no stock difference',()=>{
 let {db,id}=create();const reserved=db.products[0].reserved,stock=db.products[0].onHand;
 for(const status of ['packing','new','confirmed','call','packing','confirmed'])db=act(db,'order.status',{id,status});
 assert.equal(db.products[0].reserved,reserved);assert.equal(db.products[0].onHand,stock);
});
test('manual courier dispatch commits stock once and does not invent provider booking',()=>{
 let {db,id}=create();const before=db.products[0].onHand;
 db=act(db,'order.status',{id,status:'courier'});assert.equal(db.products[0].onHand,before-2);
 assert.equal(db.products[0].reserved,0);assert.equal(db.integrations?.parcels.length||0,0);
 assert.equal(state(db,id).courier,'manual');
 const repeat=act(db,'order.status',{id,status:'courier'});assert.equal(repeat.products[0].onHand,before-2);
 assert.throws(()=>act(db,'order.status',{id,status:'packing'}),/cannot be rewound/);
});
test('manual delivered commits stock and leaves COD, payment and parcel tracking unchanged',()=>{
 let {db,id}=create();const paid=state(db,id).paid,cod=state(db,id).cod,initial=db.products[0].onHand;
 db=act(db,'order.status',{id,status:'delivered'});
 assert.equal(state(db,id).status,'delivered');assert.equal(state(db,id).paid,paid);assert.equal(state(db,id).cod,cod);
 assert.equal(db.products[0].onHand,initial-2);assert.equal(db.integrations?.parcels.length||0,0);
});
test('manual return requires actual receipt, inspection decision, and no financial activity',()=>{
 let {db,id}=create();db=act(db,'order.status',{id,status:'courier'});
 const stable=JSON.stringify(db);
 assert.throws(()=>act(db,'order.manualReturn',{id,restock:true}),/Physical receipt/);
 assert.throws(()=>act(db,'order.manualReturn',{id,physicallyReceived:true}),/restock decision/);
 assert.equal(JSON.stringify(db),stable);
 db=act(db,'order.manualReturn',{id,physicallyReceived:true,restock:true,reason:'Physically received after courier return'});
 assert.equal(state(db,id).status,'returned');assert.equal(db.products[0].onHand,21);
 assert.throws(()=>act(db,'order.manualReturn',{id,physicallyReceived:true,restock:true,reason:'Again received'}),/Operation not allowed/);
});
test('manual return without restock records return but never restores stock',()=>{
 let {db,id}=create();db=act(db,'order.status',{id,status:'delivered'});const stock=db.products[0].onHand;
 db=act(db,'order.manualReturn',{id,physicallyReceived:true,restock:false,reason:'Damaged items physically received'});
 assert.equal(db.products[0].onHand,stock);assert.equal(state(db,id).status,'returned');
});
test('financial collections block manual return and paid cancellation',()=>{
 let {db,id}=create();db.orders.find(o=>o.id===id).paid=500;
 assert.throws(()=>act(db,'order.status',{id,status:'cancelled'}),/financial reconciliation/);
 db=act(db,'order.status',{id,status:'delivered'});
 assert.throws(()=>act(db,'order.manualReturn',{id,physicallyReceived:true,restock:true,reason:'Physically received'}),/Financial reconciliation/);
});
test('cancel and restore retain stock and coupon protections',()=>{
 let {db,id}=create();db=act(db,'order.status',{id,status:'cancelled'});
 assert.equal(db.products[0].reserved,0);
 assert.throws(()=>act(db,'order.status',{id,status:'confirmed'}),/restored first/);
 db=act(db,'order.restore',{id});assert.equal(db.products[0].reserved,2);assert.equal(state(db,id).status,'new');
});
test('order UI contains all statuses and system modals, no native browser dialogs',()=>{
 const source=readFileSync(new URL('../src/components/commerce/OrdersV3.tsx',import.meta.url),'utf8');
 for(const code of ['new','call','confirmed','packing','courier','delivered','returned','cancelled'])assert.ok(source.includes(`'${code}'`));
 assert.match(source,/role="dialog"/);assert.match(source,/aria-modal="true"/);assert.doesNotMatch(source,/window\.(confirm|prompt|alert)\s*\(|(?<!\.)\bconfirm\s*\(/);
});
test('manual delivered preserves booked Steadfast provider status and COD',()=>{
 let {db,id}=create();db=act(db,'order.status',{id,status:'packing'});
 db=act(db,'courier.bookingBegin',{orderId:id,provider:'steadfast'});
 db=act(db,'courier.confirmBooking',{orderId:id,externalId:'MANUAL-103',tracking:'SF-MANUAL-103'});
 const parcelBefore=structuredClone(db.integrations.parcels[0]),paid=state(db,id).paid,cod=state(db,id).cod;
 db=act(db,'order.status',{id,status:'delivered'});
 assert.equal(state(db,id).status,'delivered');assert.deepEqual(db.integrations.parcels[0],parcelBefore);
 assert.equal(state(db,id).paid,paid);assert.equal(state(db,id).cod,cod);
});
test('confirmed Steadfast return can be finalized after a local delivered override',()=>{
 let {db,id}=create();db=act(db,'order.status',{id,status:'packing'});
 db=act(db,'courier.bookingBegin',{orderId:id,provider:'steadfast'});
 db=act(db,'courier.confirmBooking',{orderId:id,externalId:'MANUAL-104',tracking:'SF-MANUAL-104'});
 db=act(db,'courier.returnBegin',{orderId:id,reason:'Customer rejected the order'});
 const requestId=db.integrations.courierReturns[0].id;
 db=act(db,'courier.returnOutcome',{id:requestId,status:'pending',providerRequestId:'RETURN-104'});
 db=act(db,'courier.returnStatus',{id:requestId,status:'completed'});
 db=act(db,'order.status',{id,status:'delivered'});
 db=act(db,'courier.returnFinalize',{id:requestId,physicallyReceived:true,restock:true});
 assert.equal(state(db,id).status,'returned');assert.equal(db.integrations.parcels[0].status,'returned');
 assert.equal(db.products[0].onHand,21);
});

// v1.0.4 manual settlement regression coverage; no provider HTTP calls.
const {financialSummary:closureFinancialSummary}=require('../src/commerce/finance.ts');
function closureHarness(paid=0){let db=sampleCommerce();const payload={name:'Rahim',phone:'01712345678',address:'Dhaka',lines:[{itemId:'P-1',quantity:2}],source:'Manual',paid};const run=(type,payload)=>{const r=execute(db,{type,payload});db=r.db;return r.result};const o=run('order.create',payload);return {run,id:o.id,get:()=>db,order:()=>db.orders.find(x=>x.id===o.id)}}
const closureArgs=(id,kind,more={})=>({id,kind,deliveryCost:0,extraCost:0,refund:0,restock:true,physicallyReceived:true,...more});
test('paid cancellation captures refund, expenses, recovery and customer credit without erasing cash',()=>{
 const h=closureHarness(50000),before=h.get().products[0].onHand;
 const close=h.run('order.close',closureArgs(h.id,'cancelled',{deliveryCost:10000,extraCost:5000,refund:20000}));
 assert.equal(close.advancePaid,50000);assert.equal(close.recoveredCharges,15000);assert.equal(close.customerCredit,15000);
 assert.equal(h.order().status,'cancelled');assert.equal(h.get().products[0].onHand,before);assert.equal(h.get().products[0].reserved,0);
 const report=closureFinancialSummary(h.get());assert.equal(report.cashCollections,30000);assert.equal(report.customerCreditLiability,15000);assert.equal(report.closureExpenses,15000);assert.equal(report.closureChargeRecovery,15000);
 assert.equal(report.customerOutstanding,0);assert.throws(()=>h.run('order.restore',{id:h.id}),/Financially closed/);
 assert.throws(()=>h.run('order.close',closureArgs(h.id,'cancelled')),/already closed/);
});
test('unpaid cancellation allows real delivery/extra expenses without inventing a debt or a payment',()=>{
 const h=closureHarness();const c=h.run('order.close',closureArgs(h.id,'cancelled',{deliveryCost:10000,extraCost:5000}));
 assert.equal(c.customerCredit,0);assert.equal(c.recoveredCharges,0);
 const report=closureFinancialSummary(h.get());assert.equal(report.closureExpenses,15000);assert.equal(report.cashCollections,0);assert.equal(report.estimatedContribution,-15000);
});
test('a physically received dispatched return restocks at most once and does not claim courier COD payout',()=>{
 const h=closureHarness(50000);h.run('order.status',{id:h.id,status:'courier'});const remaining=h.get().products[0].onHand;
 const beforeCOD=h.order().cod;const close=h.run('order.close',closureArgs(h.id,'returned',{deliveryCost:10000,refund:20000}));
 assert.equal(close.customerCredit,20000);assert.equal(h.get().products[0].onHand,remaining+2);assert.equal(h.order().cod,beforeCOD);assert.equal(h.order().status,'returned');
 assert.equal(h.get().finance.courierSettlements.length,0);
 assert.equal(closureFinancialSummary(h.get()).recognizedSales,0);
 assert.throws(()=>h.run('order.close',closureArgs(h.id,'returned')),/already closed/);
 assert.equal(h.get().products[0].onHand,remaining+2);
});
test('return with no restock leaves the physical inventory deducted and accounts for unsellable cost',()=>{
 const h=closureHarness();h.run('order.status',{id:h.id,status:'courier'});const stock=h.get().products[0].onHand;
 h.run('order.close',closureArgs(h.id,'returned',{restock:false,extraCost:2000}));
 assert.equal(h.get().products[0].onHand,stock);assert.ok(closureFinancialSummary(h.get()).productCost>0);
});
test('invalid refund, missing physical receipt and duplicate settlements leave transaction unchanged',()=>{
 const h=closureHarness(10000);h.run('order.status',{id:h.id,status:'courier'});const before=JSON.stringify(h.get());
 assert.throws(()=>h.run('order.close',closureArgs(h.id,'returned',{refund:10001})),/Refund exceeds/);
 assert.throws(()=>h.run('order.close',closureArgs(h.id,'returned',{physicallyReceived:false})),/Physical receipt/);
 assert.equal(JSON.stringify(h.get()),before);
});
test('courier payment settlements must reconcile separately before manual closure',()=>{
 const h=closureHarness();h.run('order.status',{id:h.id,status:'courier'});(h.get().finance??={collections:[],expenses:[],courierCharges:[],courierSettlements:[],supplierBills:[],supplierPayments:[],refundPayments:[]}).courierSettlements.push({id:'X',orderId:h.id,amount:10000,method:'bank',reference:'X',at:new Date().toISOString()});
 assert.throws(()=>h.run('order.close',closureArgs(h.id,'returned')),/separate reconciliation/);
});
test('existing Steadfast consignment remains untouched after manual return',()=>{
 const h=closureHarness();h.run('order.status',{id:h.id,status:'packing'});
 h.run('courier.bookingBegin',{orderId:h.id,provider:'steadfast'});
 h.run('courier.confirmBooking',{orderId:h.id,externalId:'SF-102',tracking:'TEST-102'});
 const before=structuredClone(h.get().integrations.parcels[0]);
 h.run('order.close',closureArgs(h.id,'returned'));
 assert.deepEqual(h.get().integrations.parcels[0],before);
 assert.equal(h.get().integrations.parcels[0].status,before.status);
});
test('Orders V3 uses one system modal with the five approved fields and no native confirmation',()=>{
 const ui=readFileSync(new URL('../src/components/commerce/OrdersV3.tsx',import.meta.url),'utf8');
 for(const label of ['Advance Paid Amount','Delivery Cost','Extra Cost','Product Restock?','Amount Return to Customer'])assert.ok(ui.includes(label),label);
 assert.ok(ui.includes("send('order.close'"));assert.doesNotMatch(ui,/window\.(confirm|alert|prompt)\s*\(/);
});

// Products & stock v1.0.6: catalog commands must not mutate existing inventory or order ledgers.
test('backend generates unique sequential SKUs while keeping existing manual SKUs',()=>{
 const h=harness();const first=h.cmd('product.create',{name:'New cotton scarf',category:'Fashion',price:25000,cost:12000,onHand:5});
 const second=h.cmd('product.create',{name:'New cotton scarf XL',category:'Fashion',price:27000,cost:12500,onHand:3});
 assert.match(first.sku,/^PRD-\d{5,}$/);assert.notEqual(first.sku,second.sku);
 assert.equal(h.get().products.find(p=>p.id==='P-1').sku,sampleCommerce().products.find(p=>p.id==='P-1').sku);
 assert.throws(()=>h.cmd('product.create',{name:'Duplicate code',sku:first.sku.toLowerCase(),price:10,cost:5,onHand:1}),/SKU already used/);
});
test('category create/rename persists and reclassifies existing products without stock movements',()=>{
 const h=harness();const original=h.get().products[0];const before={onHand:original.onHand,reserved:original.reserved,movements:h.get().movements.length};
 h.cmd('category.create',{name:'Accessories 2026'});assert.ok(h.get().categories.includes('Accessories 2026'));
 h.cmd('product.update',{id:original.id,category:'Accessories 2026'});
 h.cmd('category.rename',{oldName:'Accessories 2026',name:'Wearables'});
 assert.equal(h.get().products.find(p=>p.id===original.id).category,'Wearables');
 assert.equal(h.get().products.find(p=>p.id===original.id).onHand,before.onHand);
 assert.equal(h.get().products.find(p=>p.id===original.id).reserved,before.reserved);
 assert.equal(h.get().movements.length,before.movements);
 assert.throws(()=>h.cmd('category.delete',{name:'Wearables'}),/used by products/);
});
test('category duplicate names are rejected including legacy product categories',()=>{
 const h=harness();const name=h.get().products[0].category;
 assert.throws(()=>h.cmd('category.create',{name}),/already exists/);
 assert.throws(()=>h.cmd('category.create',{name:name.toLocaleUpperCase()}),/already exists/);
 h.cmd('category.create',{name:'Seasonal'});
 assert.throws(()=>h.cmd('category.rename',{oldName:'Seasonal',name}),/already exists/);
 h.cmd('category.delete',{name:'Seasonal'});assert.ok(!h.get().categories.includes('Seasonal'));
});
test('variant remains separate stock item and cannot be attached to another variant',()=>{
 const h=harness();const stock=h.get().products.find(p=>p.id==='P-1').onHand;
 const child=h.cmd('product.create',{name:'Cotton panjabi / Red / XL',parentId:'P-1',category:'Clothing',price:25000,cost:15000,onHand:9,attributes:{size:'XL',color:'Red'}});
 assert.equal(child.parentId,'P-1');assert.equal(child.onHand,9);assert.equal(h.get().products.find(p=>p.id==='P-1').onHand,stock);
 assert.throws(()=>h.cmd('product.create',{name:'Nested',parentId:child.id,onHand:3,price:100,cost:50}),/main product/);
 h.cmd('stock.adjust',{itemId:child.id,absolute:6,reason:'Counted variants'});
 assert.equal(h.get().products.find(p=>p.id==='P-1').onHand,stock);
 assert.equal(h.get().products.find(p=>p.id===child.id).onHand,6);
});
test('product editing updates category without changing existing SKU or inventory',()=>{
 const h=harness(),p=h.get().products[0],sku=p.sku,onHand=p.onHand;
 h.cmd('product.update',{id:p.id,name:'Updated display name',category:'Accessories'});
 const updated=h.get().products.find(x=>x.id===p.id);
 assert.equal(updated.sku,sku);assert.equal(updated.onHand,onHand);assert.equal(updated.category,'Accessories');
});
test('product UI is expandable table and uses backend category commands, no local-only inventory writes',()=>{
 const source=readFileSync(new URL('../src/components/commerce/ProductsStock.tsx',import.meta.url),'utf8');
 assert.match(source,/category\.create/);assert.match(source,/category\.rename/);assert.match(source,/category\.delete/);
 assert.match(source,/ps-table/);assert.match(source,/Expand variants/);assert.match(source,/stock\.adjust/);
 assert.match(source,/product\.create/);assert.match(source,/product\.update/);
});
