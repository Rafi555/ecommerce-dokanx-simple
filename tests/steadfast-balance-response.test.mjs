import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
const require=createRequire(import.meta.url);
const ts=require('typescript');
const dir=mkdtempSync(path.join(tmpdir(),'zymerce-balance-'));
try {
 const source=readFileSync(new URL('../src/integrations/steadfast-balance.ts',import.meta.url),'utf8');
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 // Only the error-class import is stubbed in the isolated unit test.
 writeFileSync(path.join(dir,'core.js'),"class IntegrationError extends Error{constructor(m,s){super(m);this.status=s}};exports.IntegrationError=IntegrationError;");
 writeFileSync(path.join(dir,'steadfast-balance.js'),js);
 const {parseSteadfastBalance:parse}=require(path.join(dir,'steadfast-balance.js'));
 test('Steadfast documented positive balance confirms credential validation',()=>{
  assert.deepEqual(parse({status:200,current_balance:12450}),{verified:true,balance:12450});
 });
 test('zero and negative Steadfast balances are valid',()=>{
  assert.equal(parse({status:200,current_balance:0}).balance,0);
  assert.equal(parse({status:200,current_balance:'-10.50'}).balance,-10.5);
 });
 test('rejects legacy response field, missing balance, bad status and malformed values',()=>{
  for(const bad of [{response:'123'},{status:401,current_balance:123},{status:200,response:'123'},{status:200,current_balance:null},{status:200,current_balance:''},{status:200,current_balance:'bad'},null]){
   assert.throws(()=>parse(bad));
  }
 });
 test('configuration route calls verified get_balance endpoint without booking a parcel',()=>{
  const route=readFileSync(new URL('../src/app/api/integrations/steadfast/config/route.ts',import.meta.url),'utf8');
  assert.match(route,/parseSteadfastBalance\(data\)/);
  assert.match(route,/\$\{trustedBase\}\/get_balance/);
  assert.doesNotMatch(route,/create_order/);
 });
} finally {
 // Tests are registered synchronously, and references are already loaded.
 rmSync(dir,{recursive:true,force:true});
}
