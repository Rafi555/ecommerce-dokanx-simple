import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const route=fs.readFileSync(new URL('../src/app/api/storefronts/tracking/verify/route.ts',import.meta.url),'utf8');
const ui=fs.readFileSync(new URL('../src/components/storefront/StorefrontManager.tsx',import.meta.url),'utf8');
test('Meta diagnostic calls actual /events endpoint, not dataset read lookup',()=>{
 assert.match(route,/graph\.facebook\.com\/v25\.0\/\$\{encodeURIComponent\(settings\.pixelId\)\}\/events/);
 assert.match(route,/method:'POST'/);
 assert.doesNotMatch(route,/\?fields=id/);
});
test('diagnostic does not mutate orders, sales or persisted CAPI settings',()=>{
 assert.doesNotMatch(route,/mutateCommerce|writeDocument|putMetaSettings|Purchase'/);
 assert.match(route,/event_name:'ZymerceConnectionTest'/);
 assert.match(route,/test_event_code:testCode/);
});
test('diagnostic hashes consented email and does not echo bearer token',()=>{
 assert.match(route,/b\.confirmed!==true/);
 assert.match(route,/createHash\('sha256'\)\.update\(email\)\.digest\('hex'\)/);
 assert.match(route,/replaceAll\(token,'\[redacted\]'\)/);
 assert.match(route,/Outcome uncertain; check Test Events/);
});
test('admin requires own email, test code and consent; cannot send silently',()=>{
 assert.match(ui,/testEventCode:testCode,email:testEmail,confirmed:testConfirmed/);
 assert.match(ui,/!testConfirmed\|\|!testCode\.trim\(\)\|\|!testEmail\.trim\(\)/);
 assert.match(ui,/Send CAPI test event/);
 assert.doesNotMatch(ui,/Test saved CAPI connection \(read-only\)/);
});
