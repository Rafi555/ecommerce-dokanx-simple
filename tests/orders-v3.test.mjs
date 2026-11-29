import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);const ts=require('typescript');
const folder=mkdtempSync(path.join(tmpdir(),'orders-v3-'));
for(const filename of ['engine','model','finance','seed']){
 const original=readFileSync(new URL(`../src/commerce/${filename}.ts`,import.meta.url),'utf8');
 const compiled=ts.transpileModule(original,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
 writeFileSync(path.join(folder,`${filename}.js`),compiled.outputText);
}
const {execute}=require(path.join(folder,'engine.js'));const {sampleCommerce}=require(path.join(folder,'seed.js'));
const run=(db,type,payload,requestId)=>execute(db,{type,payload,requestId}).db;
const create=(db)=>run(db,'order.create',{name:'Rahim',phone:'01712345678',address:'Dhaka',lines:[{itemId:'P-1',quantity:1}],shipping:8000});
test('operational status can move back and forth without duplicate stock movements',()=>{
 let db=create(sampleCommerce());const o=db.orders[0],item=db.products.find(p=>p.id===o.lines[0].itemId),initial=item.reserved;
 for(const status of ['confirmed','packing','call','confirmed','new','packing'])db=run(db,'order.status',{id:o.id,status});
 assert.equal(db.orders[0].status,'packing');assert.equal(db.products.find(p=>p.id===item.id).reserved,initial);assert.equal(db.movements.filter(x=>x.orderId===o.id).length,0);
});
test('order edits atomically recalculate stock, overridden price, discount and COD',()=>{
 let db=create(sampleCommerce());const original=db.orders[0],other=db.products.find(p=>p.id!==original.lines[0].itemId&&p.published);
 assert.ok(other);const previousStock=db.products.find(p=>p.id===original.lines[0].itemId).reserved;
 db=run(db,'order.edit',{id:original.id,address:'Mirpur Dhaka',lines:[{itemId:other.id,quantity:2,unitPrice:90000}],manualDiscount:10000,shipping:8000});
 const updated=db.orders[0];assert.equal(updated.address,'Mirpur Dhaka');assert.equal(updated.total,178000);assert.equal(updated.cod,178000);assert.equal(updated.manualDiscount,10000);assert.equal(db.products.find(p=>p.id===original.lines[0].itemId).reserved,previousStock-1);assert.equal(db.products.find(p=>p.id===other.id).reserved,2);
});
test('failed edit cannot mutate original reserved stock or finances',()=>{
 let db=create(sampleCommerce());const id=db.orders[0].id;const before=JSON.stringify(db);
 assert.throws(()=>run(db,'order.edit',{id,lines:[{itemId:'P-1',quantity:10000,unitPrice:500}],manualDiscount:0}),/Insufficient available stock/);
 assert.equal(JSON.stringify(db),before);
});
test('public storefront cannot override product price using a crafted cart request',()=>{
 let db=sampleCommerce();db=run(db,'order.create',{name:'Rahim',phone:'01712345678',address:'Dhaka',channel:'storefront',lines:[{itemId:'P-1',quantity:1,unitPrice:1}]});
 assert.equal(db.orders[0].lines[0].unitPrice,db.products.find(p=>p.id==='P-1').price);
});
test('courier booking claim blocks duplicate and uncertain retry',()=>{
 let db=create(sampleCommerce());const id=db.orders[0].id;
 db=run(db,'order.status',{id,status:'confirmed'});db=run(db,'order.status',{id,status:'packing'});
 db=run(db,'courier.bookingBegin',{orderId:id,provider:'steadfast'});const before=JSON.stringify(db);
 assert.throws(()=>run(db,'courier.bookingBegin',{orderId:id,provider:'steadfast'}),/Existing booking attempt/);
 assert.equal(JSON.stringify(db),before);
 db=run(db,'courier.bookingOutcome',{orderId:id,state:'uncertain',error:'Timeout'});
 assert.throws(()=>run(db,'courier.bookingBegin',{orderId:id,provider:'steadfast'}),/reconciled/);
});
test('V3 desktop/mobile interfaces and filtered data source are present',()=>{
 const source=readFileSync(new URL('../src/components/commerce/OrdersV3.tsx',import.meta.url),'utf8');
 for(const term of ['ov3-table','ov3-mobile','ov3-line-header','manualDiscount','type="date"','courier.book','order.edit'])assert.ok(source.includes(term),term);
});
test('cleanup',()=>rmSync(folder,{recursive:true,force:true}));
test('unknown courier result may be cleared only with verified provider non-booking',()=>{
 let db=create(sampleCommerce());const id=db.orders[0].id;
 db=run(db,'order.status',{id,status:'confirmed'});db=run(db,'order.status',{id,status:'packing'});
 db=run(db,'courier.bookingBegin',{orderId:id,provider:'steadfast'});
 db=run(db,'courier.bookingOutcome',{orderId:id,state:'uncertain',error:'Network timeout'});
 assert.throws(()=>run(db,'courier.bookingRelease',{orderId:id,verifiedNotCreated:true,reason:'short'}),/Explicit provider verification/);
 db=run(db,'courier.bookingRelease',{orderId:id,verifiedNotCreated:true,reason:'Checked exact invoice in Steadfast portal and absent'});
 db=run(db,'courier.bookingBegin',{orderId:id,provider:'steadfast'});
 assert.equal(db.integrations.bookingAttempts.filter(x=>x.orderId===id).length,2);
});
