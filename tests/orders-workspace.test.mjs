import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const file=readFileSync(new URL('../src/components/commerce/CommerceScreens.tsx',import.meta.url),'utf8');
const orders=file.slice(file.indexOf('export function M2Orders('),file.indexOf('export function M2Products('));
test('order list provides status, payment and search filters without fake states',()=>{
 for(const token of ['paymentFilter','setStatusFilter','setPayFilter','setPerPage','ow-table-scroller','ow-mobile-list'])assert.ok(orders.includes(token),token);
 assert.ok(!orders.includes("['fake'"));
});
test('notes, guarded statuses and courier dispatch use existing commerce commands',()=>{
 for(const token of ["send('order.note'","send('order.status'",'nexts[o.status]','Select courier'])assert.ok(orders.includes(token),token);
});
test('payment view derives collections and does not treat courier COD as manual customer collection',()=>{
 assert.ok(orders.includes('db.finance?.collections'));
 assert.ok(orders.includes("send('finance.collection'"));
 assert.ok(orders.includes("!o.courier&&o.status!=='cancelled'"));
});
test('full details are separate and there are no staff assignment or AI call buttons',()=>{
 for(const token of ['form===\'details\'','selected.lines.map','selected.adId','selected.conversationId'])assert.ok(orders.includes(token),token);
 for(const token of ['AI Auto Call','Order Agent','Packing By','Return Confirmed By'])assert.ok(!orders.includes(token),token);
});
