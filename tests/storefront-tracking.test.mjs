import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
const folder=mkdtempSync(path.join(tmpdir(),'zymerce-tracking-'));
try{
 for(const name of ['model','finance','engine','seed']){const file=new URL(`../src/commerce/${name}.ts`,import.meta.url);const compiled=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},reportDiagnostics:true});assert.equal(compiled.diagnostics?.filter(d=>d.category===ts.DiagnosticCategory.Error).length||0,0);writeFileSync(path.join(folder,name+'.js'),compiled.outputText)}
 const {sampleCommerce}=require(path.join(folder,'seed.js')),{execute}=require(path.join(folder,'engine.js'));
 const make=(db,consent=true,id='checkout-test-123456789')=>execute(db,{type:'order.create',requestId:id,payload:{name:'Test Buyer',phone:'01700000000',address:'Test address',channel:'storefront',lines:[{itemId:db.products.find(p=>p.published).id,quantity:1}],metaConsent:consent,metaPixelId:'12345678901234',metaEventId:'zymerce_purchase_'+'a'.repeat(32),metaPhoneHash:'b'.repeat(64),metaSourceUrl:'https://example.com/shop/checkout'}});
 test('consented order produces one atomic Meta event and preserves source transaction',()=>{let db=sampleCommerce();const out=make(db);assert.equal(out.db.metaOutbox?.length,1);assert.equal(out.db.metaOutbox[0].status,'pending');assert.equal(out.db.metaOutbox[0].orderId,out.result.id);assert.equal(db.metaOutbox,undefined);const duplicated=make(out.db);assert.strictEqual(duplicated.db,out.db);assert.equal(duplicated.db.metaOutbox.length,1)});
 test('unconsented order creates no tracking event',()=>{const out=make(sampleCommerce(),false);assert.equal(out.db.metaOutbox,undefined)});
 test('claim/finish refuses duplicate sends, preserves completed state',()=>{let db=make(sampleCommerce()).db;const id=db.metaOutbox[0].id;db=execute(db,{type:'tracking.claim',payload:{id}}).db;assert.equal(db.metaOutbox[0].status,'sending');assert.throws(()=>execute(db,{type:'tracking.claim',payload:{id}}),/not pending/);db=execute(db,{type:'tracking.finish',payload:{id,status:'sent'}}).db;assert.equal(db.metaOutbox[0].status,'sent');assert.throws(()=>execute(db,{type:'tracking.claim',payload:{id}}),/not pending/)});
 test('failed event may be retried with stable ID, uncertain result cannot auto retry',()=>{let db=make(sampleCommerce()).db;const id=db.metaOutbox[0].id;db=execute(db,{type:'tracking.claim',payload:{id}}).db;db=execute(db,{type:'tracking.finish',payload:{id,status:'failed',error:'HTTP 400'}}).db;db=execute(db,{type:'tracking.claim',payload:{id}}).db;assert.equal(db.metaOutbox[0].attempts,2);db=execute(db,{type:'tracking.finish',payload:{id,status:'uncertain'}}).db;assert.throws(()=>execute(db,{type:'tracking.claim',payload:{id}}),/not pending/)});
}finally{test('remove storefront tracking test temporary files',()=>rmSync(folder,{recursive:true,force:true}))}
