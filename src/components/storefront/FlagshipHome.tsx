'use client';
/**
 * Flagship storefront layouts for two distinct retail niches.
 * Presentation-only: product, cart and payment remain in the shared commerce engine.
 * Avoids any user-specific data or ad tracking inside storefront theme components.
 */
import Link from 'next/link';
import {ArrowRight, ArrowUpRight, Check, Headphones, Search, ShieldCheck, ShoppingBag, Truck, Zap, Plus} from 'lucide-react';
import type {HomeProps} from './NicheHome';
import type {StoreTheme,StoreAppearance} from '@/storefront/themes';
import {money} from '@/storefront/cart';
import '@/app/flagship-storefront.css';
import {StorefrontCTA} from './StorefrontCTA';
export type StoreLanguage='en'|'bn';
type Props=HomeProps&{language:StoreLanguage};
type Product=HomeProps['products'][number];
const safe=(s?:string)=>s&&(/^(https:\/\/|\/uploads\/storefront\/)/i.test(s))?s:undefined;
const copy={
 en:{shop:'Shop the collection',discover:'Explore the collection',new:'NEW SEASON',fashionTitle:'Modern essentials. Timeless style.',fashionBody:'Thoughtfully chosen pieces for the way you live, work and celebrate.',techKicker:'YOUR NEXT UPGRADE',techTitle:'Technology that fits your life.',techBody:'Discover useful devices, effortless everyday upgrades and straightforward pricing.',collections:'Curated for you',fashionCats:['New arrivals','Everyday wear','Occasion edit','Accessories'],techCats:['Audio','Smart devices','Mobile essentials','Everyday tech'],edit:'The collection',shopNow:'Shop now',viewProduct:'View details',add:'Add to cart',available:'Available',out:'Out of stock',filter:'Search the collection',noItems:'No products match your search.',noProducts:'Your products will appear here once added in the admin.',fashionStory:'Designed for everyday moments',fashionStoryBody:'Explore considered style, with pieces that are easy to wear and easy to love.',techStory:'Find the right fit, not just the latest release',techStoryBody:'Compare the details that matter, then order with confidence.',all:'All products',delivery:'Delivery across Bangladesh',cod:'Cash on delivery available',support:'Customer support',explore:'Explore products',heroImage:'Campaign image'},
 bn:{shop:'কালেকশন দেখুন',discover:'কালেকশন ঘুরে দেখুন',new:'নতুন সিজন',fashionTitle:'প্রতিদিনের স্টাইলে নতুন মাত্রা।',fashionBody:'অফিস, উৎসব আর প্রতিদিনের জন্য বেছে নেওয়া পোশাক।',techKicker:'আপনার নতুন আপগ্রেড',techTitle:'প্রতিদিনের জন্য সহজ প্রযুক্তি।',techBody:'কাজের গ্যাজেট, পরিষ্কার দাম ও প্রয়োজনীয় তথ্য একসাথে।',collections:'আপনার জন্য নির্বাচিত',fashionCats:['নতুন কালেকশন','প্রতিদিনের পোশাক','উৎসবের পোশাক','অ্যাক্সেসরিজ'],techCats:['অডিও','স্মার্ট ডিভাইস','মোবাইল অ্যাক্সেসরিজ','দৈনন্দিন প্রযুক্তি'],edit:'নির্বাচিত পণ্য',shopNow:'এখনই কিনুন',viewProduct:'বিস্তারিত দেখুন',add:'কার্টে যোগ করুন',available:'স্টকে আছে',out:'স্টক শেষ',filter:'পণ্য খুঁজুন',noItems:'এই নামে কোনো পণ্য নেই।',noProducts:'অ্যাডমিন থেকে পণ্য যোগ করলে এখানে দেখাবে।',fashionStory:'প্রতিদিনের প্রতিটি মুহূর্তে',fashionStoryBody:'যত্নে বাছাই করা পোশাক ও সহজ কেনাকাটার অভিজ্ঞতা।',techStory:'শুধু নতুন নয়, সঠিক পণ্যটি বেছে নিন',techStoryBody:'আপনার জন্য গুরুত্বপূর্ণ বৈশিষ্ট্য দেখে নিশ্চিন্তে অর্ডার করুন।',all:'সব পণ্য',delivery:'সারা বাংলাদেশে ডেলিভারি',cod:'ক্যাশ অন ডেলিভারি সুবিধা',support:'কাস্টমার সাপোর্ট',explore:'পণ্য দেখুন',heroImage:'ক্যাম্পেইন ছবি'}
};
const defaultHeroes={
 fashion:{desktop:'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1800&q=85',mobile:'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=85'},
 gadgets:{desktop:'https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=1800&q=85',mobile:'https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=900&q=85'}
};
function HeroImage({desktop,mobile,alt}:{desktop:string;mobile:string;alt:string}){return <picture className="ff-hero-image"><source media="(max-width:700px)" srcSet={safe(mobile)||safe(desktop)}/><img src={safe(desktop)||defaultHeroes.fashion.desktop} alt={alt} fetchPriority="high"/></picture>}
function ProductCard({p,onAdd,lang,style}:{p:Product;onAdd:()=>void;lang:StoreLanguage;style:'fashion'|'gadgets'}){const c=copy[lang];return <article className={`ff-product ff-product-${style}`}><Link href={`/shop/product/${encodeURIComponent(p.id)}`} className="ff-product-image">{safe(p.imageUrl)?<img src={p.imageUrl} alt={p.name} loading="lazy"/>:<span className="ff-no-image">{lang==='en'?'Product photography':'পণ্যের ছবি'}</span>}</Link><div className="ff-product-info"><p className="ff-product-eyebrow">{p.category}</p><Link href={`/shop/product/${encodeURIComponent(p.id)}`} className="ff-product-title">{p.name}</Link>{style==='gadgets'&&<span className="ff-product-sku">SKU {p.sku}</span>}<div className="ff-product-price"><strong>{money(p.price)}</strong><button type="button" onClick={onAdd} disabled={!p.available} aria-label={`${c.add}: ${p.name}`} title={c.add}><Plus size={16}/>{style==='gadgets'&&<span>{c.add}</span>}</button></div></div></article>}
export default function FlagshipHome({theme,appearance,products,query,onQuery,onAdd,slide,onSlide,language}:Props){
 const c=copy[language];const fashion=theme.id==='fashion';const key=fashion?'fashion':'gadgets';const categories=fashion?c.fashionCats:c.techCats;
 const activeBanners=appearance.banners.filter(b=>b.enabled!==false);const selected=activeBanners.length?activeBanners[slide%activeBanners.length]:undefined;
 const heroText=selected?.title&&selected.title!==theme.hero.title?selected.title:(fashion?c.fashionTitle:c.techTitle);
 const heroBody=selected?.subtitle&&selected.subtitle!==theme.hero.subtitle?selected.subtitle:(fashion?c.fashionBody:c.techBody);
 const heroCta=selected?.cta&&selected.cta!==theme.hero.cta?selected.cta:c.shopNow;
 const photos=defaultHeroes[key];const imageDesktop=selected?.desktopImage||photos.desktop;const imageMobile=selected?.mobileImage||selected?.desktopImage||photos.mobile;
 const target=selected?.href&&/^(\/|#)/.test(selected.href)?selected.href:'#products';
 const visible=products.filter(p=>p.name.toLocaleLowerCase().includes(query.toLocaleLowerCase())||p.category.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
 return <div className={`ff-page ff-${key}`}>
  <section className="ff-hero" aria-label={fashion?'Fashion collection':'Gadgets collection'}>
   <div className="ff-hero-copy">{appearance.showHeroEyebrow!==false&&selected?.showEyebrow!==false&&<div className="ff-hero-eyebrow"><span className="ff-line"/>{selected?.eyebrow||(fashion?c.new:c.techKicker)}</div>}<h1>{heroText}</h1><p>{heroBody}</p><StorefrontCTA className="ff-primary-cta" banner={selected} href={target} label={heroCta}/>{fashion&&<span className="ff-hero-caption">AN EDIT FOR EVERYDAY LIFE — 2026</span>}{!fashion&&<div className="ff-tech-points"><span><ShieldCheck size={15}/>{c.support}</span><span><Truck size={15}/>{c.delivery}</span></div>}</div>
   <div className="ff-hero-visual"><HeroImage desktop={imageDesktop} mobile={imageMobile} alt={c.heroImage}/>{fashion&&<span className="ff-photo-caption">THE EVERYDAY EDIT / 01</span>}</div>
  </section>
  {activeBanners.length>1&&appearance.bannerMode==='slider'&&<div className="ff-slider-controls" aria-label="Banners">{activeBanners.map((b,i)=><button key={b.id} type="button" className={slide===i?'active':''} onClick={()=>onSlide(i)} aria-label={`Banner ${i+1}`} aria-pressed={slide===i}/>)}</div>}
  {appearance.showHighlights&&<div className="ff-service-line"><span><Truck size={15}/>{c.delivery}</span><span><ShoppingBag size={15}/>{c.cod}</span><span><Headphones size={15}/>{c.support}</span></div>}
  <div className="ff-width">
    {appearance.showCategories&&<section className="ff-category-section" id="collections"><div className="ff-heading"><div><span className="ff-eyebrow">{fashion?'THE EDIT':'DISCOVER BY CATEGORY'}</span><h2>{appearance.sectionLabels?.categories||c.collections}</h2></div><a href="#products">{c.all}<ArrowRight size={16}/></a></div><div className="ff-category-list">{categories.map((x,i)=><a key={x} href="#products"><span className="ff-category-number">0{i+1}</span><strong>{x}</strong></a>)}</div></section>}
    <section className="ff-catalog" id="products"><div className="ff-heading"><div><span className="ff-eyebrow">{fashion?'CURATED SELECTION':'SHOP THE LATEST'}</span><h2>{appearance.sectionLabels?.products||c.edit}</h2></div><label className="ff-search"><Search size={17}/><input aria-label={c.filter} placeholder={c.filter} value={query} onChange={e=>onQuery(e.target.value)}/></label></div><div className="ff-product-grid">{visible.length?visible.map(p=><ProductCard key={p.id} p={p} lang={language} style={key} onAdd={()=>onAdd(p)}/>):<p className="ff-empty">{products.length?c.noItems:c.noProducts}</p>}</div></section>
    {appearance.showStory!==false&&<section className="ff-story"><div className="ff-story-copy"><span className="ff-eyebrow">{fashion?'THE ATELIER NOTES':'THE SMARTER CHOICE'}</span><h2>{appearance.sectionLabels?.story|| (fashion?c.fashionStory:c.techStory)}</h2><p>{fashion?c.fashionStoryBody:c.techStoryBody}</p><a href="#products">{c.explore}<ArrowRight size={17}/></a></div><div className="ff-story-image"><img src={fashion?'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1100&q=82':'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=1100&q=82'} alt={fashion?'Fashion editorial':'Everyday technology'} loading="lazy"/></div></section>}
  </div>
 </div>
}
