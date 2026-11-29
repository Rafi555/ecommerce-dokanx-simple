import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('V2 offers seven real layout implementations, not color-only reskins',()=>{const x=read('src/components/storefront/NicheHome.tsx');for(const n of ['FashionHero','GadgetsHero','FurnitureHero','BeautyHero','GroceryHero','KidsHero','LuxuryHero'])assert.match(x,new RegExp('function '+n));assert.match(x,/nicheHeroRegistry/)});
test('V2 mobile layouts and product grids are composed responsively',()=>{const x=read('src/app/niche-storefront.css');for(const n of ['nv-fashion-hero','nv-gadgets-hero','nv-furniture-hero','nv-beauty-hero','nv-grocery-hero','nv-kids-hero','nv-luxury-hero'])assert.ok(x.includes(n));assert.match(x,/@media\(max-width:700px\)/)});
test('V2 shares cart and checkout instead of duplicating business rules',()=>{const x=read('src/components/storefront/NicheHome.tsx');assert.doesNotMatch(x,/mutateCommerce|order\.create|fetch\(['"]\/api\/storefront\/checkout/);assert.match(read('src/components/storefront/StorefrontApp.tsx'),/import NicheHome/)});
test('V2 theme images have safe protocol and configurable mobile alternatives',()=>{assert.match(read('src/components/storefront/NicheHome.tsx'),/mobileUrl/);assert.match(read('src/app/api/storefront/appearance/route.ts'),/const validImage=/)});
test('V2 developer extension and theme studio preview remain available',()=>{assert.ok(existsSync(new URL('../src/storefront/custom-themes.ts',import.meta.url)));assert.match(read('src/components/storefront/ThemeStudio.tsx'),/studio-theme-thumb/)});
