import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root=process.cwd();
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
test('Fashion and Gadget use professional flagship components with separate compositions',()=>{
 const src=read('src/components/storefront/FlagshipHome.tsx');
 assert.ok(src.includes("ff-${key}"));assert.match(src,/key=fashion/);assert.match(src,/type StoreLanguage='en'\|'bn'/);
 assert.match(src,/onAdd\(p\)/);assert.match(src,/\/shop\/product\//);
});
test('Shopper language defaults English, persists separately from admin and merchant can configure default',()=>{
 const app=read('src/components/storefront/StorefrontApp.tsx');
 const themes=read('src/storefront/themes.ts');
 const studio=read('src/components/storefront/ThemeStudio.tsx');
 assert.match(app,/useState<StoreLanguage>\('en'\)/);
 assert.match(app,/zymerce-shopper-language/);
 assert.match(themes,/language:'en'/);
 assert.match(studio,/স্টোরফ্রন্টের ডিফল্ট ভাষা/);
});
test('Shared cart and checkout are still used by flagship storefronts',()=>{
 const app=read('src/components/storefront/StorefrontApp.tsx');
 assert.match(app,/addCart\(/);assert.match(app,/api\/storefront\/checkout/);
 assert.match(app,/FlagshipHome/);
 assert.doesNotMatch(read('src/components/storefront/FlagshipHome.tsx'),/fetch\('\/api\/storefront\/checkout/);
});
test('Design avoids decorative emojis inside flagship home and maintains mobile responsive rules',()=>{
 const css=read('src/app/flagship-storefront.css');
 assert.match(css,/@media\(max-width:700px\)/);
 assert.match(css,/\.ff-gadgets \.ff-product-grid/);
 assert.doesNotMatch(read('src/components/storefront/FlagshipHome.tsx'),/theme\.emoji/);
});
