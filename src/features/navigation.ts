import type {Locale} from '@/lib/types';
/** Product navigation is data-driven so future modules can be added without editing the shell. */
export const groups=[
 {bn:'ব্যবসা পরিচালনা',en:'Run business',items:[['dashboard','ড্যাশবোর্ড','Dashboard'],['orders','অর্ডার ম্যানেজমেন্ট','Order management'],['pos','POS বিক্রি','POS sales'],['products','পণ্য ও স্টক','Products & stock'],['customers','কাস্টমার ও বাকি','Customers & credit'],['accounting','হিসাব ও লাভ-ক্ষতি','Accounting & profit']]},
 {bn:'বিক্রি বাড়ান',en:'Grow sales',items:[['marketing','মার্কেটিং ও প্রমোশন','Marketing & promotions'],['facebook','ফেসবুক বিজ্ঞাপন','Facebook Ads'],['landing','ল্যান্ডিং পেজ','Landing pages'],['inbox','মেসেজ ও মডারেটর','Inbox & moderators'],['ai','AI ব্যবসা বিশ্লেষণ','AI business analysis']]},
 {bn:'ডেলিভারি ও কেনাকাটা',en:'Fulfillment & purchase',items:[['couriers','কুরিয়ার ও COD','Couriers & COD'],['returns','রিটার্ন ও এক্সচেঞ্জ','Returns & exchanges'],['suppliers','সাপ্লায়ার ও কেনাকাটা','Suppliers & purchase']]},
 {bn:'অন্যান্য',en:'Other',items:[['reports','রিপোর্ট','Reports'],['seo','SEO ও গুগল সেটআপ','SEO & Google'],['settings','সেটিংস','Settings'],['tutorials','শেখার কেন্দ্র','Learning center']]}
] as const;
export type PageId=(typeof groups)[number]['items'][number][0];
export function pageLabel(id:string,locale:Locale){for(const group of groups){for(const it of group.items){if(it[0]===id)return locale==='bn'?it[1]:it[2]}}return id}
export const statusLabels:Record<string,[string,string]>={new:['নতুন','New'],call:['কল করা বাকি','Call pending'],confirmed:['কনফার্ম','Confirmed'],packing:['প্যাকিং চলছে','Packing'],courier:['কুরিয়ারে পাঠানো','Sent to courier'],delivered:['ডেলিভারি সম্পন্ন','Delivered'],returned:['রিটার্ন','Returned'],cancelled:['বাতিল','Cancelled']};
