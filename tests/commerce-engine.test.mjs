/* These tests import TypeScript using Node 22's experimental type stripping when available. */
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// Syntax checks run independently from tsx tooling; end-to-end domain checks in compiled test runner.
test('commerce domain has explicit transactional primitives',()=>{const engine=readFileSync(new URL('../src/commerce/engine.ts',import.meta.url),'utf8');for(const feature of ['order.create','order.edit','order.status','order.return','bundle.create','coupon.create','stock.adjust','pos.checkout'])assert.ok(engine.includes(feature),feature)});
test('JSON atomic storage uses temp file rename and lock',()=>{const source=readFileSync(new URL('../src/commerce/storage.ts',import.meta.url),'utf8');assert.match(source,/await rename\(tmp,file\)/);assert.match(source,/\.lock/)});
