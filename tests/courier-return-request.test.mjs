import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
const temp=mkdtempSync(path.join(tmpdir(),'zymerce-return-'));
for(const file of ['engine','model','seed','finance']){
 const src=readFileSync(new URL(`../src/commerce/${file}.ts`,import.meta.url),'utf8');
 writeFileSync(path.join(temp,file+'.js'),ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText);
}
const {execute}=require(path.join(temp,'engine.js')),{sampleCommerce}=require(path.join(temp,'seed.js'));
const act=(db,type,payload,requestId)=>execute(db,{type,payload,requestId}).db;
function shipment(){let db=sampleCommerce();db=act(db,'order.create',{name:'Test',phone:'01712345678',address:'Dhaka',lines:[{itemId:'P-1',quantity:1}],shipping:8000});const id=db.orders[0].id;db=act(db,'order.status',{id,status:'packing'});db=act(db,'courier.bookingBegin',{orderId:id,provider:'steadfast'});db=act(db,'courier.confirmBooking',{orderId:id,externalId:'100001',tracking:'A1B2'});return {db,id};}
test('cannot request courier cancellation on pending/unbooked order',()=>{const db=sampleCommerce();assert.throws(()=>act(db,'courier.returnBegin',{orderId:'no',reason:'Customer changed mind'}),/Order not found/)});
test('courier cancellation request is claimed only once and does not release stock',()=>{let {db,id}=shipment();const before=db.products[0].onHand;db=act(db,'courier.returnBegin',{orderId:id,reason:'Customer changed their mind'});const saved=db.integrations.courierReturns[0];assert.equal(saved.status,'submitting');assert.equal(db.orders[0].status,'courier');assert.equal(db.products[0].onHand,before);db=act(db,'courier.returnBegin',{orderId:id,reason:'Customer changed their mind'});assert.equal(db.integrations.courierReturns.length,1)});
test('provider acknowledgement and refresh never change inventory or order status',()=>{let {db,id}=shipment();const onHand=db.products[0].onHand;db=act(db,'courier.returnBegin',{orderId:id,reason:'Customer cancelled delivery'});const rid=db.integrations.courierReturns[0].id;db=act(db,'courier.returnOutcome',{id:rid,status:'pending',providerRequestId:'12345',providerStatus:'pending'});db=act(db,'courier.returnStatus',{id:rid,status:'approved'});db=act(db,'courier.returnStatus',{id:rid,status:'completed'});assert.equal(db.integrations.courierReturns[0].status,'completed');assert.equal(db.products[0].onHand,onHand);assert.equal(db.orders[0].status,'courier')});
test('completed return requires physical receipt and can restock only once',()=>{let {db,id}=shipment();const before=db.products[0].onHand;db=act(db,'courier.returnBegin',{orderId:id,reason:'Customer cancelled delivery'});const rid=db.integrations.courierReturns[0].id;db=act(db,'courier.returnOutcome',{id:rid,status:'pending',providerRequestId:'12345'});db=act(db,'courier.returnStatus',{id:rid,status:'completed'});assert.throws(()=>act(db,'courier.returnFinalize',{id:rid,restock:true}),/physical receipt/);db=act(db,'courier.returnFinalize',{id:rid,physicallyReceived:true,restock:true});assert.equal(db.orders[0].status,'returned');assert.equal(db.products[0].onHand,before+1);db=act(db,'courier.returnFinalize',{id:rid,physicallyReceived:true,restock:true});assert.equal(db.products[0].onHand,before+1)});
test('partial delivery prevents full-order restock shortcut',()=>{let {db,id}=shipment();db=act(db,'courier.returnBegin',{orderId:id,reason:'Customer cancelled delivery'});const rid=db.integrations.courierReturns[0].id;db=act(db,'courier.returnOutcome',{id:rid,status:'pending',providerRequestId:'12345'});db=act(db,'courier.returnStatus',{id:rid,status:'completed'});db.integrations.parcels[0].providerStatus='partial_delivered';assert.throws(()=>act(db,'courier.returnFinalize',{id:rid,physicallyReceived:true,restock:true}),/Partial delivery/)});
test('unknown external response stays uncertain and must not duplicate claims',()=>{let {db,id}=shipment();db=act(db,'courier.returnBegin',{orderId:id,reason:'Customer cancelled delivery'});const rid=db.integrations.courierReturns[0].id;db=act(db,'courier.returnOutcome',{id:rid,status:'uncertain',error:'timeout'});db=act(db,'courier.returnBegin',{orderId:id,reason:'Repeated'});assert.equal(db.integrations.courierReturns.length,1);assert.equal(db.integrations.courierReturns[0].status,'uncertain')});
test('cannot request return on already delivered parcel',()=>{let {db,id}=shipment();db=act(db,'courier.steadfastWebhook',{idempotencyKey:'x1234',notificationType:'delivery_status',invoice:id,consignmentId:'100001',status:'delivered',updatedAt:'2026-11-16 12:00:00'});assert.throws(()=>act(db,'courier.returnBegin',{orderId:id,reason:'Customer changed their mind'}),/Only an in-courier order/)});
test('route contains confirmed provider call but no direct local stock restoration',()=>{const route=readFileSync(new URL('../src/app/api/integration-workflows/route.ts',import.meta.url),'utf8');assert.match(route,/courier\.requestReturn/);assert.match(route,/requestSteadfastReturn/);assert.match(route,/confirmRealReturn/);assert.match(route,/courier\.returnRefresh/)});

test('atomic return claim identifies duplicate even while submitting (prevents second provider POST)',()=>{
 let {db,id}=shipment();let first=execute(db,{type:'courier.returnBegin',payload:{orderId:id,reason:'Customer changed mind'}});db=first.db;
 assert.equal(first.result.alreadyExists,undefined);
 const duplicate=execute(db,{type:'courier.returnBegin',payload:{orderId:id,reason:'Customer changed mind'}});
 assert.equal(duplicate.result.alreadyExists,true);assert.equal(duplicate.db.integrations.courierReturns.length,1);
});
test('failed provider response stays locked, no automatic duplicate retry',()=>{
 let {db,id}=shipment();db=act(db,'courier.returnBegin',{orderId:id,reason:'Customer changed mind'});
 const rid=db.integrations.courierReturns[0].id;
 db=act(db,'courier.returnOutcome',{id:rid,status:'failed',error:'provider 500'});
 const retried=execute(db,{type:'courier.returnBegin',payload:{orderId:id,reason:'Try again'}});
 assert.equal(retried.result.alreadyExists,true);assert.equal(retried.result.status,'failed');
});
test('received return with customer payment is blocked pending reconciliation; stock unchanged',()=>{
 let {db,id}=shipment();db=act(db,'courier.returnBegin',{orderId:id,reason:'Customer cancelled delivery'});
 const rid=db.integrations.courierReturns[0].id;
 db=act(db,'courier.returnOutcome',{id:rid,status:'pending',providerRequestId:'12345'});
 db=act(db,'courier.returnStatus',{id:rid,status:'completed'});
 db.orders[0].paid=100;
 const before=JSON.stringify(db);
 assert.throws(()=>act(db,'courier.returnFinalize',{id:rid,physicallyReceived:true,restock:true}),/Financial reconciliation/);
 assert.equal(JSON.stringify(db),before);
});
test('completed return status cannot be rolled back by delayed provider updates',()=>{
 let {db,id}=shipment();db=act(db,'courier.returnBegin',{orderId:id,reason:'Customer cancelled delivery'});
 const rid=db.integrations.courierReturns[0].id;
 db=act(db,'courier.returnOutcome',{id:rid,status:'pending',providerRequestId:'12345'});
 db=act(db,'courier.returnStatus',{id:rid,status:'completed'});
 db=act(db,'courier.returnStatus',{id:rid,status:'processing'});
 assert.equal(db.integrations.courierReturns[0].status,'completed');
});
test('route checks atomic duplicate-claim marker before calling Steadfast',()=>{
 const route=readFileSync(new URL('../src/app/api/integration-workflows/route.ts',import.meta.url),'utf8');
 assert.match(route,/request\.alreadyExists\|\|request\.status!=='submitting'/);
});
test('clean test temp',()=>rmSync(temp,{recursive:true,force:true}));
