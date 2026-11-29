import type {CommerceDB} from './model';
/** Explicit sample data. Never silently mix demo data with real merchant records. */
export function sampleCommerce():CommerceDB {return {
version:1,sequence:1000,
products:[
{id:'P-1',sku:'PANJ-L-01',name:'প্রিমিয়াম পাঞ্জাবি — L',category:'পোশাক',price:122500,cost:68000,onHand:21,reserved:0,reorderAt:6,published:true,attributes:{size:'L'}},
{id:'P-2',sku:'OIL-1L-03',name:'সরিষার তেল ১ লিটার',category:'গ্রোসারি',price:70000,cost:48000,onHand:35,reserved:0,reorderAt:10,published:true},
{id:'P-3',sku:'HNY-500-04',name:'খাঁটি মধু ৫০০ গ্রাম',category:'গ্রোসারি',price:65000,cost:39000,onHand:14,reserved:0,reorderAt:10,published:true},
{id:'P-4',sku:'CF-500-05',name:'প্রিমিয়াম কফি',category:'খাবার',price:99000,cost:51000,onHand:18,reserved:0,reorderAt:7,published:true},
{id:'P-5',sku:'SHAM-01',name:'শ্যাম্পু',category:'সৌন্দর্য',price:60000,cost:34000,onHand:12,reserved:0,reorderAt:4,published:true},
{id:'P-6',sku:'COND-01',name:'কন্ডিশনার',category:'সৌন্দর্য',price:50000,cost:28000,onHand:7,reserved:0,reorderAt:4,published:true},
],bundles:[{id:'B-1',sku:'HAIR-COMBO',name:'হেয়ার কেয়ার বান্ডেল',price:89900,components:[{itemId:'P-5',quantity:1},{itemId:'P-6',quantity:1}],active:true}],
coupons:[{code:'WELCOME100',kind:'fixed',amount:10000,minimum:100000,maxUses:100,used:0,active:true},{code:'SAVE10',kind:'percent',amount:10,minimum:50000,maxUses:100,used:0,active:true}],
promotions:[{id:'OFFER-1',title:'৳২,০০০+ ফ্রি ডেলিভারি',kind:'free_shipping',discountValue:0,minimum:200000,active:false}],
orders:[],customers:[{id:'C-1',name:'রহিম উদ্দিন',phone:'01712345678',address:'মিরপুর, ঢাকা',group:'VIP',consent:true,createdAt:'2026-11-15T08:00:00Z'}],movements:[],returns:[],idempotency:[]}; }
