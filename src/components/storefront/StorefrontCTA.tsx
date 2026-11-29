import {ArrowRight,ArrowUpRight} from 'lucide-react';
import type {Banner} from '@/storefront/themes';
/** Shared CTA presentation. The theme editor owns visibility/icon/style, not the shopping engine. */
export function StorefrontCTA({banner,href,label,className=''}:{banner?:Banner;href:string;label:string;className?:string}){
 if(banner?.ctaVisible===false)return null;
 const icon=banner?.ctaIcon||'none';
 const style=banner?.ctaStyle||'solid';
 return <a className={`${className} store-cta-${style}`} href={href}>{label}{icon==='right'?<ArrowRight size={17}/>:icon==='diagonal'?<ArrowUpRight size={17}/>:null}</a>;
}
