import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
const folder=mkdtempSync(path.join(tmpdir(),'zymerce-steady-'));
for(const filename of ['engine','model','finance','seed']){
 const source=readFileSync(new URL(`../src/commerce/${filename}.ts`,import.meta.url),'utf8');
 writeFileSync(path.join(folder,filename+'.js'),ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText);
}
const {execute}=require(path.join(folder,'engine.js')),{sampleCommerce}=require(path.join(folder,'seed.js'));
const act=(db,type,payload,requestId)=>execute(db,{type,payload,requestId}).db;
const order=(db)=>act(db,'order.create',{name:'Rahim',phone:'01712345678',address:'Dhaka',lines:[{itemId:'P-1',quantity:1}],shipping:8000});
test('cancel and restore reserves stock again, and then order can be edited',()=>{
 let db=order(sampleCommerce()),o=db.orders[0],pid=o.lines[0].itemId;
 db=act(db,'order.status',{id:o.id,status:'cancelled'});assert.equal(db.products.find(p=>p.id===pid).reserved,0);
 db=act(db,'order.restore',{id:o.id});assert.equal(db.orders[0].status,'new');assert.equal(db.products.find(p=>p.id===pid).reserved,1);
 assert.equal(db.orderEvents.at(-1).kind,'restored');
 db=act(db,'order.edit',{id:o.id,address:'Mirpur 10, Dhaka'});assert.equal(db.orders[0].address,'Mirpur 10, Dhaka');
 assert.throws(()=>act(db,'order.restore',{id:o.id}),/Operation not allowed/);
});
test('restore rejects out of stock without mutating the order',()=>{
 let db=order(sampleCommerce()),o=db.orders[0],pid=o.lines[0].itemId;
 db=act(db,'order.status',{id:o.id,status:'cancelled'});db.products.find(p=>p.id===pid).onHand=0;
 const before=JSON.stringify(db);assert.throws(()=>act(db,'order.restore',{id:o.id}),/Insufficient available stock/);assert.equal(JSON.stringify(db),before);
});
test('confirmed booking commits reserved stock and saves consignment atomically',()=>{
 let db=order(sampleCommerce()),o=db.orders[0],pid=o.lines[0].itemId;
 db=act(db,'order.status',{id:o.id,status:'packing'});db=act(db,'courier.bookingBegin',{orderId:o.id,provider:'steadfast'});
 db=act(db,'courier.confirmBooking',{orderId:o.id,externalId:'54321',tracking:'SF-123'});
 assert.equal(db.orders[0].status,'courier');assert.equal(db.orders[0].stockCommitted,true);
 assert.equal(db.products.find(p=>p.id===pid).reserved,0);
 const stable=JSON.stringify(db);db=act(db,'courier.confirmBooking',{orderId:o.id,externalId:'54321',tracking:'SF-123'});assert.equal(JSON.stringify(db),stable);
});
test('verified signed webhook domain event marks confirmed delivery, not COD paid',()=>{
 let db=order(sampleCommerce()),o=db.orders[0];db=act(db,'order.status',{id:o.id,status:'packing'});
 db=act(db,'courier.bookingBegin',{orderId:o.id,provider:'steadfast'});
 db=act(db,'courier.confirmBooking',{orderId:o.id,externalId:'54321',tracking:'SF-123'});
 db=act(db,'courier.steadfastWebhook',{idempotencyKey:'test-key-1',notificationType:'delivery_status',invoice:o.id,consignmentId:'54321',status:'delivered',updatedAt:'2026-11-16 12:00:00',codAmount:db.orders[0].cod,deliveryCharge:10000});
 assert.equal(db.orders[0].status,'delivered');assert.equal(db.integrations.parcels[0].status,'delivered');assert.equal(db.orders[0].paid,0);
 assert.equal(db.integrations.parcels[0].reportedDeliveryCharge,10000);
 const before=JSON.stringify(db);db=act(db,'courier.steadfastWebhook',{idempotencyKey:'test-key-1',notificationType:'delivery_status',invoice:o.id,consignmentId:'54321',status:'delivered'});assert.equal(JSON.stringify(db),before);
});
test('wrong consignment, invoice and unsafe rollback all rejected',()=>{
 let db=order(sampleCommerce()),o=db.orders[0];db=act(db,'order.status',{id:o.id,status:'packing'});db=act(db,'courier.bookingBegin',{orderId:o.id,provider:'steadfast'});db=act(db,'courier.confirmBooking',{orderId:o.id,externalId:'54321'});
 assert.throws(()=>act(db,'courier.steadfastWebhook',{idempotencyKey:'bad-id',notificationType:'delivery_status',consignmentId:'54321',invoice:'WRONG',status:'delivered'}),/invoice mismatch/);
 db=act(db,'courier.steadfastWebhook',{idempotencyKey:'delivered',notificationType:'delivery_status',consignmentId:'54321',invoice:o.id,status:'delivered',updatedAt:'2026-11-16 12:00:00'});
 db=act(db,'courier.steadfastWebhook',{idempotencyKey:'older',notificationType:'delivery_status',consignmentId:'54321',invoice:o.id,status:'pending',updatedAt:'2026-11-16 11:00:00'});
 assert.equal(db.orders[0].status,'delivered');assert.equal(db.integrations.parcels[0].status,'delivered');
});
test('server webhook uses raw-body HMAC and not browser crypto',()=>{
 const route=readFileSync(new URL('../src/app/api/webhooks/steadfast/route.ts',import.meta.url),'utf8');
 for(const marker of ['createHmac','timingSafeEqual','idempotency-key','arrayBuffer','mutateCommerce'])assert.ok(route.includes(marker),marker);
});
test('cancelled paid order cannot release inventory until money is reconciled',()=>{
 let db=order(sampleCommerce());const id=db.orders[0].id;db.orders[0].paid=100;
 const before=JSON.stringify(db);
 assert.throws(()=>act(db,'order.status',{id,status:'cancelled'}),/financial reconciliation/);
 assert.equal(JSON.stringify(db),before);
});
test('confirmed booking attempt remains confirmed for audit',()=>{
 let db=order(sampleCommerce());const id=db.orders[0].id;
 db=act(db,'order.status',{id,status:'packing'});
 db=act(db,'courier.bookingBegin',{orderId:id,provider:'steadfast'});
 db=act(db,'courier.confirmBooking',{orderId:id,externalId:'54321'});
 assert.equal(db.integrations.bookingAttempts[0].state,'confirmed');
});
test('cleanup',()=>rmSync(folder,{recursive:true,force:true}));
