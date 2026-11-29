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
