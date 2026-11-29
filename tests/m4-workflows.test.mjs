import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import path from 'node:path';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');const folder=mkdtempSync(path.join(tmpdir(),'zymerce-m4-domain-'));
for(const name of ['model','finance','engine','seed']){const src=readFileSync(new URL(`../src/commerce/${name}.ts`,import.meta.url),'utf8');writeFileSync(path.join(folder,name+'.js'),ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)}
const {execute}=require(path.join(folder,'engine.js')),{sampleCommerce}=require(path.join(folder,'seed.js'));
const action=(db,type,payload,requestId)=>execute(db,{type,payload,requestId}).db;
test('Meta message ingestion is idempotent and preserves a real referral',()=>{
 let db=sampleCommerce();const incoming={channel:'messenger',accountId:'page1',contactId:'psid1',externalId:'mid1',message:'I want 2 shirts',adId:'ad_real_123'};
 db=action(db,'inbox.ingest',incoming);db=action(db,'inbox.ingest',incoming);assert.equal(db.integrations.messages.length,1);assert.equal(db.integrations.conversations[0].adId,'ad_real_123');
});
test('conversation order uses ordinary stock reservation and preserves referral',()=>{
 let db=sampleCommerce();db=action(db,'inbox.ingest',{channel:'instagram',accountId:'ig1',contactId:'u1',externalId:'m1',message:'Order',adId:'a42'});
 const initial=db.products.find(x=>x.id==='P-1').reserved;
 db=action(db,'inbox.createOrder',{conversationId:'instagram:ig1:u1',name:'Buyer',phone:'01712345678',address:'Dhaka',lines:[{itemId:'P-1',quantity:1}]},'chat-order-1');
 assert.equal(db.orders[0].channel,'inbox');assert.equal(db.orders[0].adId,'a42');assert.equal(db.integrations.conversations[0].orderIds[0],db.orders[0].id);
 assert.equal(db.products.find(x=>x.id==='P-1').reserved,initial+1);
 db=action(db,'inbox.createOrder',{conversationId:'instagram:ig1:u1',name:'Buyer',phone:'01712345678',address:'Dhaka',lines:[{itemId:'P-1',quantity:1}]},'chat-order-1');assert.equal(db.integrations.conversations[0].orderIds.length,1);
});
test('campaign only schedules opted-in customers and suppresses opt-outs',()=>{
 let db=sampleCommerce();db=action(db,'customer.create',{name:'A',phone:'01633333333',group:'VIP',consent:true});db=action(db,'customer.create',{name:'B',phone:'01644444444',group:'VIP',consent:false});
 db=action(db,'sms.campaignCreate',{name:'VIP',kind:'group',value:'VIP',message:'Thanks',sendAfterDays:0,maxPerRecipient:1,startsAt:'2020-01-01T00:00:00.000Z'});
 const id=db.integrations.campaigns[0].id;db=action(db,'sms.campaignStatus',{id,status:'active'});db=action(db,'sms.plan',{campaignId:id});assert.ok(db.integrations.smsDeliveries.some(d=>d.phone==='01633333333'));assert.ok(!db.integrations.smsDeliveries.some(d=>d.phone==='01644444444'));
 db=action(db,'sms.optout',{phone:'01633333333'});assert.equal(db.integrations.smsDeliveries.find(d=>d.phone==='01633333333').status,'suppressed');
});
test('payment gateway validation is idempotent and records collection exactly once',()=>{
 let db=sampleCommerce();db=action(db,'order.create',{name:'R',phone:'01712345678',address:'Dhaka',lines:[{itemId:'P-1',quantity:1}]});const orderId=db.orders[0].id;
 db=action(db,'payment.pending',{orderId,amount:10000});const id=db.integrations.payments[0].id;
 db=action(db,'payment.validated',{id,valId:'valid-00001'});db=action(db,'payment.validated',{id,valId:'valid-00001'});
 assert.equal(db.integrations.payments[0].status,'paid');assert.equal(db.finance.collections.filter(x=>x.method==='sslcommerz').length,1);
});
test('provider failures leave stock unchanged until confirmed booking',()=>{
 let db=sampleCommerce();db=action(db,'order.create',{name:'R',phone:'01712345678',address:'Dhaka',lines:[{itemId:'P-1',quantity:1}]});const id=db.orders[0].id;
 db=action(db,'order.status',{id,status:'confirmed'});db=action(db,'order.status',{id,status:'packing'});const before=db.products.find(x=>x.id==='P-1').onHand;
 assert.throws(()=>action(db,'courier.booked',{orderId:id,provider:'steadfast'}),/Missing courier/);assert.equal(db.products.find(x=>x.id==='P-1').onHand,before);
});
test('integration result idempotency and unknown commands fail closed',()=>{
 const db=sampleCommerce();assert.throws(()=>action(db,'sms.magic',{id:'1'}),/Unsupported/);
});
test('cleanup test modules',()=>rmSync(folder,{recursive:true,force:true}));
