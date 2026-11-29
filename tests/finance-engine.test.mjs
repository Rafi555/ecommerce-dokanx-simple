import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const ts = require('typescript');
const folder=mkdtempSync(path.join(tmpdir(),'zymerce-finance-tests-'));
for(const name of ['model','finance','engine','seed']){
 const source=readFileSync(new URL(`../src/commerce/${name}.ts`,import.meta.url),'utf8');
 const output=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
 writeFileSync(path.join(folder,`${name}.js`),output.outputText);
}
const {sampleCommerce}=require(path.join(folder,'seed.js'));
const {execute}=require(path.join(folder,'engine.js'));
const {financialSummary,courierNetDue}=require(path.join(folder,'finance.js'));
const act=(db,type,payload,requestId)=>execute(db,{type,payload,requestId}).db;
const shop=(status='delivered')=>{
 let db=sampleCommerce();db=act(db,'order.create',{name:'Rahim',phone:'01712345678',address:'Dhaka',lines:[{itemId:'P-2',quantity:2}],shipping:10000,paid:0});
 const o=db.orders[0];db=act(db,'order.status',{id:o.id,status:'confirmed'});db=act(db,'order.status',{id:o.id,status:'packing'});db=act(db,'order.status',{id:o.id,status:'courier',courier:'Pathao'});
 if(status==='delivered')db=act(db,'order.status',{id:o.id,status:'delivered'});
 return {db,id:o.id};
};
test('delivered sale creates courier receivable not collected cash',()=>{const {db,id}=shop();const r=financialSummary(db);assert.equal(r.courierOutstanding,db.orders[0].cod);assert.equal(r.cashCollections,0);assert.equal(r.customerOutstanding,0);assert.ok(r.recognizedSales>0);assert.equal(courierNetDue(db,db.orders[0]),db.orders[0].cod)});
test('undelivered courier order is not receivable',()=>{const {db}=shop('courier');assert.equal(financialSummary(db).courierOutstanding,0);assert.equal(financialSummary(db).recognizedSales,0)});
test('courier charge + settlement reduce outstanding, overpayment is rejected without mutating state',()=>{let {db,id}=shop();db=act(db,'courier.charge',{orderId:id,deliveryFee:8000,returnFee:0,otherFee:0});const due=db.orders[0].cod-8000;db=act(db,'courier.settle',{orderId:id,amount:due,reference:'BATCH-1'});assert.equal(financialSummary(db).courierOutstanding,0);assert.equal(financialSummary(db).cashCollections,due);const before=JSON.stringify(db);assert.throws(()=>act(db,'courier.settle',{orderId:id,amount:100,reference:'BATCH-2'}),/exceeds/);assert.equal(JSON.stringify(db),before)});
test('expense and supplier payments support partial balance without overpayment',()=>{let db=sampleCommerce();db=act(db,'finance.expense',{amount:25000,category:'advertising'});db=act(db,'supplier.bill',{supplier:'ABC',amount:100000});const bill=db.finance.supplierBills[0];db=act(db,'supplier.payment',{billId:bill.id,amount:25000});const s=financialSummary(db);assert.equal(s.advertising,25000);assert.equal(s.supplierOutstanding,75000);assert.throws(()=>act(db,'supplier.payment',{billId:bill.id,amount:76000}),/exceeds/)});
test('manual credit collection is bounded and idempotent',()=>{let db=sampleCommerce();db=act(db,'order.create',{name:'R',phone:'01712345678',lines:[{itemId:'P-1',quantity:1}],paid:20000});const o=db.orders[0];db=act(db,'finance.collection',{orderId:o.id,amount:40000,method:'bkash'},'collection-one');const n=financialSummary(db).customerOutstanding;db=act(db,'finance.collection',{orderId:o.id,amount:40000,method:'bkash'},'collection-one');assert.equal(financialSummary(db).customerOutstanding,n);assert.equal(db.finance.collections.length,1);assert.throws(()=>act(db,'finance.collection',{orderId:o.id,amount:o.total,method:'cash'}),/exceeds/)});
test('returns generate refund liability and recorded refund paid reduces liability',()=>{let {db,id}=shop();db=act(db,'order.return',{id,items:[{itemId:'P-2',quantity:1,restock:true}],refund:35000});const r=db.returns[0];assert.equal(financialSummary(db).refundLiability,35000);db=act(db,'finance.refundPaid',{returnId:r.id,amount:20000});assert.equal(financialSummary(db).refundLiability,15000);assert.throws(()=>act(db,'finance.refundPaid',{returnId:r.id,amount:20000}),/exceeds/)});
test('source compatibility with existing M2 JSON lacking finance property',()=>{let db=sampleCommerce();assert.equal(db.finance,undefined);db=act(db,'finance.expense',{category:'packaging',amount:100});assert.equal(db.finance.expenses.length,1)});
test('clean temporary files',()=>{rmSync(folder,{recursive:true,force:true})});
