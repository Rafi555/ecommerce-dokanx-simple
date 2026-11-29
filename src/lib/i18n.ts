import type {Locale} from './types';
/** Central dictionary for shared UI strings. Screen-specific bilingual copy is kept near the screen. */
const messages={
 bn:{welcome:'স্বাগতম! আপনার ব্যবসার হালচাল',search:'অর্ডার, পণ্য বা কাস্টমার খুঁজুন...',demo:'নমুনা তথ্য',today:'আজ',all:'সব',add:'নতুন যোগ করুন',save:'সংরক্ষণ করুন',cancel:'বাতিল',close:'বন্ধ',detail:'বিস্তারিত',edit:'এডিট',delete:'মুছুন',settings:'সেটিংস',quick:'দ্রুত কাজ',export:'ডাউনলোড CSV',empty:'কোনো তথ্য পাওয়া যায়নি',viewAll:'সব দেখুন',active:'সক্রিয়',offline:'সংযুক্ত নয়',apply:'প্রয়োগ',reset:'রিসেট',tutorial:'কীভাবে করবেন?',mock:'এই পর্যায়ে প্রদর্শনীর নমুনা ডেটা; বাস্তব API বা পেমেন্ট চালু নয়।',filter:'ফিল্টার'},
 en:{welcome:'Welcome! Your business overview',search:'Search orders, products or customers...',demo:'Sample records',today:'Today',all:'All',add:'Add new',save:'Save',cancel:'Cancel',close:'Close',detail:'Details',edit:'Edit',delete:'Delete',settings:'Settings',quick:'Quick actions',export:'Download CSV',empty:'No data found',viewAll:'View all',active:'Active',offline:'Not connected',apply:'Apply',reset:'Reset',tutorial:'How does this work?',mock:'Sample presentation data; live APIs and payments are not activated at this stage.',filter:'Filter'}
};
export const t=(locale:Locale,key:keyof typeof messages.bn)=>messages[locale][key];
export const bi=(locale:Locale,bn:string,en:string)=>locale==='bn'?bn:en;
export const money=(n:number,locale:Locale)=>'৳'+new Intl.NumberFormat(locale==='bn'?'bn-BD':'en-US',{maximumFractionDigits:0}).format(n);
export const digit=(n:number,locale:Locale)=>new Intl.NumberFormat(locale==='bn'?'bn-BD':'en-US').format(n);
