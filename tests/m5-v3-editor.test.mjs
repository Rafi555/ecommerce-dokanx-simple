import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
test('V3 editor includes quick and advanced modes, draft and publish',()=>{
 const s=read('src/components/storefront/ThemeStudio.tsx');
 for(const term of ['সহজ সেটআপ','অ্যাডভান্সড','ড্রাফট সংরক্ষণ','পরিবর্তন প্রকাশ করুন','/api/storefront/appearance/draft','studioPreview=1'])assert.ok(s.includes(term),term);
});
test('V3 image endpoint is guarded and validates image signature and size',()=>{
 const s=read('src/app/api/storefront/media/route.ts');
 for(const term of ["NODE_ENV==='production'","COMMERCE_DEMO_ACCESS",'MAX_SIZE','jpeg','png','webp','randomUUID'])assert.ok(s.includes(term),term);
});
test('V3 CTA can be hidden or set to no icon without changing checkout',()=>{
 const model=read('src/storefront/themes.ts');const cta=read('src/components/storefront/StorefrontCTA.tsx');
 assert.ok(model.includes('ctaVisible'));assert.ok(model.includes('ctaIcon'));assert.ok(cta.includes("ctaVisible===false"));assert.ok(cta.includes("||'none'"));
});
test('V3 live preview uses origin-checked postMessage instead of publishing',()=>{
 const studio=read('src/components/storefront/ThemeStudio.tsx');const shop=read('src/components/storefront/StorefrontApp.tsx');
 assert.ok(studio.includes('postMessage'));assert.ok(shop.includes('event.origin!==window.location.origin'));assert.ok(shop.includes("studioPreview')!=='1'"));
});
test('V3 storefront supports uploaded local media, sections and adjustable labels',()=>{
 const api=read('src/app/api/storefront/appearance/route.ts');
 for(const term of ['logoUrl','sectionLabels','showStory','enabled','ctaVisible'])assert.ok(api.includes(term),term);
 assert.ok(existsSync('src/app/studio-v3.css'));
});
