import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=(x)=>readFileSync(new URL('../'+x,import.meta.url),'utf8');
test('Steadfast settings use owner authorization and do not return credentials',()=>{
 const route=read('src/app/api/integrations/steadfast/config/route.ts');
 assert.match(route,/requireOwner\(req\)/);assert.match(route,/ownerWrite\(req\)/);
 assert.match(route,/get_balance/);assert.doesNotMatch(route,/create_order/);
});
test('Steadfast credentials are server-encrypted with authenticated encryption',()=>{
 const code=read('src/server/steadfast-config.ts');
 assert.match(code,/aes-256-gcm/);assert.match(code,/SESSION_SECRET/);assert.match(code,/mysqlPutDocument/);
 assert.doesNotMatch(code,/NEXT_PUBLIC_/);
});
test('Steadfast booking and lookups read dynamic saved credentials',()=>{
 assert.match(read('src/integrations/courier.ts'),/getSteadfastSettings/);
 assert.match(read('src/integrations/steadfast-lookup.ts'),/getSteadfastSettings/);
});
