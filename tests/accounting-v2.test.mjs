import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
const folder=mkdtempSync(path.join(tmpdir(),'zymerce-accounting-v2-'));
try{
 for(const name of ['model','finance','engine','seed']){
  const source=readFileSync(new URL(`../src/commerce/${name}.ts`,import.meta.url),'utf8');
  const out=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
  assert.equal(out.diagnostics?.filter(x=>x.category===ts.DiagnosticCategory.Error).length||0,0);
  writeFileSync(path.join(folder,`${name}.js`),out.outputText);
 }
 const {sampleCommerce}=require(path.join(folder,'seed.js'));
 const {execute}=require(path.join(folder,'engine.js'));
 const {financialSummary,accountingSnapshot,fixedAssetValue}=require(path.join(folder,'finance.js'));
 const act=(db,type,payload,requestId)=>execute(db,{type,payload,requestId}).db;
 test('legacy JSON loads without new finance collections',()=>{const db=sampleCommerce();const s=accountingSnapshot(db);assert.equal(s.missingOpeningBalances,true);assert.ok(Array.isArray(db.finance?.fixedAssets));assert.ok(Array.isArray(db.finance?.cashAdjustments))});
 test('expense category create + category expense + legacy category preservation',()=>{let db=sampleCommerce();db=act(db,'finance.expenseCategory',{name:'Marketing events'});db=act(db,'finance.expense',{category:'Marketing events',amount:500,description:'Event'});assert.equal(db.finance.expenses[0].category,'Marketing events');assert.throws(()=>act(db,'finance.expenseCategory',{name:'marketing EVENTS'}),/Duplicate/);assert.throws(()=>act(db,'finance.expense',{category:'nonexistent',amount:100}),/Invalid/)});
 test('capital and withdrawal move tracked cash but never P&L',()=>{let db=sampleCommerce();const before=financialSummary(db).estimatedContribution;db=act(db,'finance.cashAdjustment',{kind:'owner_capital',direction:'add',amount:50000,reason:'Owner startup cash'},'owner-add');db=act(db,'finance.cashAdjustment',{kind:'owner_withdrawal',direction:'minus',amount:12000,reason:'Owner cash draw'},'owner-minus');assert.equal(accountingSnapshot(db).cashMovements,38000);assert.equal(financialSummary(db).estimatedContribution,before);assert.equal(db.finance.cashAdjustments.length,2);db=act(db,'finance.cashAdjustment',{kind:'owner_capital',direction:'add',amount:50000,reason:'Owner startup cash'},'owner-add');assert.equal(db.finance.cashAdjustments.length,2)});
 test('cash correction is tracked separately; cannot silently post without reason',()=>{let db=sampleCommerce();assert.throws(()=>act(db,'finance.cashAdjustment',{kind:'correction',direction:'minus',amount:300,reason:'bad'}),/reason/);assert.throws(()=>act(db,'finance.cashAdjustment',{kind:'owner_capital',direction:'minus',amount:300,reason:'wrong direction'}),/Direction/);assert.throws(()=>act(db,'finance.cashAdjustment',{kind:'owner_capital',direction:'add',amount:0,reason:'valid reason'}),/positive/);db=act(db,'finance.cashAdjustment',{kind:'correction',direction:'minus',amount:300,reason:'Physical count mismatch'});assert.equal(accountingSnapshot(db).corrections,-300);assert.equal(db.finance.cashAdjustments[0].reason,'Physical count mismatch');assert.equal(db.finance.cashAdjustments[0].operator,'unattributed')});
 test('asset creation is standalone, straight-line depreciation and no cash/expense posting',()=>{let db=sampleCommerce();const before=accountingSnapshot(db),expenseCount=db.finance?.expenses?.length||0;db=act(db,'finance.assetCreate',{name:'Office laptop',category:'Electronics',purchasedOn:'2024-01-01',cost:6000000,residual:600000,lifeMonths:36,note:'Existing office laptop'});const a=db.finance.fixedAssets[0];assert.equal(fixedAssetValue(a,'2025-01-01').depreciation,1800000);assert.equal(fixedAssetValue(a,'2027-12-01').bookValue,600000);assert.equal(db.finance.expenses.length,expenseCount);assert.equal(db.finance.cashAdjustments.length,0);assert.equal(accountingSnapshot(db).trackedNetCashMovement,before.trackedNetCashMovement)});
 test('invalid asset values rejected without writing',()=>{let db=sampleCommerce();assert.throws(()=>act(db,'finance.assetCreate',{name:'Laptop',purchasedOn:'2024-01-01',cost:100,residual:200,lifeMonths:24}),/Residual/);assert.throws(()=>act(db,'finance.assetCreate',{name:'Laptop',purchasedOn:'2024-01-01',cost:100,residual:0,lifeMonths:0}),/Useful/);assert.throws(()=>act(db,'finance.assetCreate',{name:'Laptop',purchasedOn:'2035-01-01',cost:100,residual:0,lifeMonths:12}),/past/);assert.equal(db.finance?.fixedAssets?.length||0,0)});
}finally{test('remove temporary transpile files',()=>rmSync(folder,{recursive:true,force:true}))}
