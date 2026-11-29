import {additionalThemes} from './custom-themes';
/** Storefront theme registry. Add themes here without touching orders, inventory, cart or checkout. */
export type ThemeId = 'fashion'|'gadgets'|'furniture'|'beauty'|'grocery'|'kids'|'accessories' | (string & {});
export type Banner = {id:string;title:string;subtitle:string;cta:string;href:string;desktopImage?:string;mobileImage?:string};
export type StoreTheme = {
  id:ThemeId; name:string;bn:string;category:string;description:string;
  color:string;ink:string;surface:string;soft:string;accent:string;
  font:'hind'|'tiro';layout:'editorial'|'tech'|'interior'|'beauty'|'market'|'playful'|'luxury' | (string & {});
  emoji:string;hero:{eyebrow:string;title:string;subtitle:string;cta:string;image:string};
  highlights:string[];banner:Banner[];
};
const img=(id:string,w=1400)=>`https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=82`;
export const builtinThemes:StoreTheme[]=[
 {id:'fashion',name:'Fashion Atelier',bn:'ফ্যাশন',category:'Fashion & Lifestyle',description:'Editorial collections and size-first shopping',color:'#633b49',ink:'#261b22',surface:'#fffaf7',soft:'#f4e9e9',accent:'#e7c5b4',font:'tiro',layout:'editorial',emoji:'👗',hero:{eyebrow:'নতুন কালেকশন • ২০২৬',title:'আপনার স্টাইল, আপনার গল্প',subtitle:'পছন্দের পোশাক, নির্ভরতার সাথে।',cta:'কালেকশন দেখুন',image:img('photo-1483985988355-763728e1935b')},highlights:['সাইজ ও কালার','নতুন কালেকশন','ক্যাশ অন ডেলিভারি'],banner:[]},
 {id:'gadgets',name:'Gadget Grid',bn:'গ্যাজেট',category:'Gadgets & Electronics',description:'Specification-led deals and product discovery',color:'#1564b8',ink:'#132a44',surface:'#f6f9fd',soft:'#e1eeff',accent:'#39c7e1',font:'hind',layout:'tech',emoji:'🎧',hero:{eyebrow:'TECH WEEK • অফার',title:'নতুন প্রযুক্তি, নতুন অভিজ্ঞতা',subtitle:'পছন্দের গ্যাজেট, স্বচ্ছ দাম ও ওয়ারেন্টি তথ্য।',cta:'ডিল দেখুন',image:img('photo-1498049794561-7780e7231661')},highlights:['ওয়ারেন্টি তথ্য','স্পেসিফিকেশন','দ্রুত অর্ডার'],banner:[]},
 {id:'furniture',name:'Warm Living',bn:'ফার্নিচার',category:'Furniture & Home',description:'Room-focused, warm interior shopping',color:'#81644a',ink:'#29231c',surface:'#faf8f2',soft:'#eee5d8',accent:'#b89a74',font:'tiro',layout:'interior',emoji:'🛋️',hero:{eyebrow:'ঘর হোক আরও সুন্দর',title:'ঘরে ফিরুক নতুন অনুভূতি',subtitle:'আপনার ঘরের প্রতিটি কোণ সাজুক যত্নে।',cta:'ডিজাইন দেখুন',image:img('photo-1600210492486-724fe5c67fb0')},highlights:['মাপ ও মেটেরিয়াল','ডেলিভারি তথ্য','ঘরভিত্তিক কালেকশন'],banner:[]},
 {id:'beauty',name:'Glow Studio',bn:'বিউটি ও স্কিনকেয়ার',category:'Beauty & Skincare',description:'Clean product storytelling and bundles',color:'#a44879',ink:'#372334',surface:'#fffbfd',soft:'#fae6f0',accent:'#f1b1cb',font:'hind',layout:'beauty',emoji:'🧴',hero:{eyebrow:'SELF CARE ESSENTIALS',title:'নিজের যত্নে একটু বেশি ভালোবাসা',subtitle:'আপনার রুটিনের জন্য নির্বাচিত বিউটি পণ্য।',cta:'পণ্য দেখুন',image:img('photo-1596462502278-27bfdc403348')},highlights:['উপাদান ও ব্যবহার','কম্বো অফার','অথেনটিসিটি'],banner:[]},
 {id:'grocery',name:'Fresh Basket',bn:'গ্রোসারি ও ফুড',category:'Grocery & Food',description:'Fast category navigation and repeat purchases',color:'#25835b',ink:'#18372b',surface:'#f8fcf7',soft:'#e5f6e8',accent:'#e8bd59',font:'hind',layout:'market',emoji:'🥬',hero:{eyebrow:'প্রতিদিনের বাজার, অনলাইনেই',title:'তাজা পণ্য, ঝামেলাহীন বাজার',subtitle:'দৈনন্দিন পছন্দের জিনিস এখন এক জায়গায়।',cta:'বাজার শুরু করুন',image:img('photo-1542838132-92c53300491e')},highlights:['দ্রুত কার্টে যোগ','পরিমাণ ও ওজন','আবার অর্ডার'],banner:[]},
 {id:'kids',name:'Little Joy',bn:'বেবি ও কিডস',category:'Baby & Kids',description:'Age filters and playful essentials',color:'#8160c7',ink:'#3b2959',surface:'#fffbf8',soft:'#f0e9ff',accent:'#ffcf81',font:'hind',layout:'playful',emoji:'🧸',hero:{eyebrow:'ছোট্ট সোনামণির জন্য',title:'ছোট্ট আনন্দের বড় আয়োজন',subtitle:'পোশাক, খেলনা আর প্রয়োজনীয় সবকিছু।',cta:'পছন্দ করুন',image:img('photo-1515488042361-ee00e0ddd4e4')},highlights:['বয়সভিত্তিক খোঁজ','সাইজ গাইড','নিরাপত্তা তথ্য'],banner:[]},
 {id:'accessories',name:'Signature Edit',bn:'অ্যাক্সেসরিজ',category:'Jewelry & Accessories',description:'High-detail premium product presentation',color:'#aa8353',ink:'#1e1c19',surface:'#fbf9f6',soft:'#efe8de',accent:'#d4b47c',font:'tiro',layout:'luxury',emoji:'⌚',hero:{eyebrow:'THE SIGNATURE EDIT',title:'সৌন্দর্যের ছোট্ট পরিচয়',subtitle:'অলংকার ও অ্যাক্সেসরিজে নিজের স্টাইল।',cta:'এক্সপ্লোর করুন',image:img('photo-1515562141207-7a88fb7ce338')},highlights:['উপহার কালেকশন','প্রিমিয়াম ডিটেইল','বিশ্বাসযোগ্য তথ্য'],banner:[]}
];
export const themeRegistry:Record<string,StoreTheme>=Object.fromEntries([...builtinThemes,...additionalThemes].map(t=>[t.id,t]));
export function registerTheme(theme:StoreTheme){if(!/^[a-z][a-z0-9-]{1,40}$/.test(theme.id))throw new Error('Invalid theme ID');if(themeRegistry[theme.id])throw new Error(`Theme ${theme.id} already exists`);themeRegistry[theme.id]=theme;}
export function getTheme(id?:string):StoreTheme{return themeRegistry[id||'']||themeRegistry.fashion;}
export function getAllThemes():StoreTheme[]{return Object.values(themeRegistry);}
export const defaultBrand={name:'আমার দোকান',phone:'01700000000',logo:'',announcement:'৳১,৫০০+ অর্ডারে বিশেষ অফার',delivery:'সারা বাংলাদেশে ডেলিভারি',description:'পছন্দের পণ্য, সাশ্রয়ী দাম, নির্ভরতার সাথে'};
export type StoreAppearance={language?:'en'|'bn';themeId:string;storeName:string;font:'hind'|'tiro';bannerMode:'single'|'slider'|'split';banners:Banner[];primaryColor?:string;showAnnouncement:boolean;showCategories:boolean;showHighlights:boolean};
export const defaultAppearance:StoreAppearance={language:'en',themeId:'fashion',storeName:'আমার দোকান',font:'hind',bannerMode:'slider',banners:[],showAnnouncement:true,showCategories:true,showHighlights:true};
/** Browser preview settings only. Milestone 7 migrates published settings to authenticated server storage. */
export const APPEARANCE_KEY='zymerce-storefront-m5-appearance';
