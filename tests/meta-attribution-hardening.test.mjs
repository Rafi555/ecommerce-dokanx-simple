import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
const tmp=mkdtempSync(path.join(tmpdir(),'zymerce-meta-attribution-'));
function load(pathname,name){const src=readFileSync(new URL('../'+pathname,import.meta.url),'utf8');const out=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},reportDiagnostics:true});assert.equal(out.diagnostics?.filter(e=>e.category===ts.DiagnosticCategory.Error).length||0,0);writeFileSync(path.join(tmp,name+'.js'),out.outputText);return require(path.join(tmp,name+'.js'))}
try{
 const track=load('src/storefront/meta-attribution.ts','attribution');
 const ip=load('src/server/meta-client-ip.ts','client-ip');
 test('Meta identifiers validate without fabricating',()=>{assert.equal(track.validMetaFbp('fb.1.1795000000000.1234567890'),true);assert.equal(track.validMetaFbc('fb.1.1795000000000.Abc_12345'),true);assert.equal(track.validMetaFbc('random'),false);assert.equal(track.metaClickId('bad;id'),false)});
 test('no consent means no browser attribution access',()=>{delete globalThis.window;assert.deepEqual(track.readMetaAttribution(false),{fbp:'',fbc:''})});
 test('consented fbclid survives navigation through session storage',()=>{
   const values=new Map();let href='https://store.example/shop?fbclid=TEST_Abc-1234';
   globalThis.window={location:{get href(){return href}},sessionStorage:{getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)}};
   globalThis.document={cookie:'_fbp=fb.1.1795000000000.1234567890'};
   track.rememberMetaClick();href='https://store.example/shop/checkout';
   const actual=track.readMetaAttribution(true);
   assert.equal(actual.fbp,'fb.1.1795000000000.1234567890');assert.match(actual.fbc,/^fb\.1\.\d{13}\.TEST_Abc-1234$/);
   delete globalThis.window;delete globalThis.document;
 });
 test('invalid click ids are ignored and stored browser cookie is preferred',()=>{
   const values=new Map();globalThis.window={location:{href:'https://store.example/shop?fbclid=invalid%20click'},sessionStorage:{getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)}};
   globalThis.document={cookie:'_fbc=fb.1.1795000000000.GoodClick; _fbp=invalid'};
   assert.deepEqual(track.readMetaAttribution(true),{fbp:'',fbc:'fb.1.1795000000000.GoodClick'});
   assert.equal(values.size,0);delete globalThis.window;delete globalThis.document;
 });
 test('untrusted proxy headers never become verified client IP',()=>{const h={get:()=> '203.0.113.44'};assert.equal(ip.verifiedMetaClientIp(h,false),'');assert.equal(ip.verifiedMetaClientIp(h,true),'203.0.113.44')});
 test('private and malformed IP rejected even when proxy trusted',()=>{for(const value of ['127.0.0.1','10.2.3.4','192.168.2.1','172.20.1.1','::1','not-an-ip'])assert.equal(ip.verifiedMetaClientIp({get:()=>value},true),'')});
 test('checkout keeps dedup ID and consent gate while adding verified tracking context',()=>{const text=readFileSync(new URL('../src/app/api/storefront/checkout/route.ts',import.meta.url),'utf8');assert.match(text,/createHash\('sha256'\)\.update\(requestId\)/);assert.match(text,/metaConsent:consent&&meta\.capiEnabled/);assert.match(text,/metaClientIp:clientIp/);assert.match(text,/validMetaFbp\(b\.fbp\)/);assert.match(text,/verifiedMetaClientIp/)});
 test('CAPI sends browser identifiers and checks events_received receipt',()=>{const text=readFileSync(new URL('../src/server/meta-capi.ts',import.meta.url),'utf8');for(const expected of ['user_data.fbp','user_data.fbc','user_data.client_ip_address','events_received===1',"event_name:'Purchase'",'event_id:event.id'])assert.ok(text.includes(expected),expected)});
 test('admin reports presence only, never raw matching identifiers',()=>{const api=readFileSync(new URL('../src/app/api/storefronts/tracking/events/route.ts',import.meta.url),'utf8');assert.match(api,/matching:\{phone:!!phoneHash/);assert.match(api,/fbp:!!fbp,fbc:!!fbc/);assert.doesNotMatch(api,/matching:\{phone:phoneHash/)});
}finally{test('clean meta attribution temp directory',()=>rmSync(tmp,{recursive:true,force:true}))}
