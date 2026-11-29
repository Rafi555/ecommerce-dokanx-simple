'use client';
import {useEffect} from 'react';
/** Storefront-only consent-gated Meta Pixel. It must NEVER be rendered in admin pages.
 * Do not accept the merchant's pasted JavaScript; only allow a numeric Pixel ID.
 * For Purchase, eventId must be the identical backend-generated CAPI event_id.
 */
declare global{interface Window{fbq?:((...args:unknown[])=>void)&{callMethod?:(...args:unknown[])=>void;queue?:unknown[][];loaded?:boolean;version?:string};_fbq?:unknown}}
export function MetaPixel({pixelId,consented}:{pixelId:string;consented:boolean}){
 useEffect(()=>{if(!consented||!/^\d{6,30}$/.test(pixelId))return;
  if(!window.fbq){const fbq=function(...args:unknown[]){if(fbq.callMethod)fbq.callMethod(...args);else (fbq.queue ||= []).push(args)} as NonNullable<Window['fbq']>;fbq.queue=[];fbq.loaded=true;fbq.version='2.0';window.fbq=fbq;window._fbq=fbq;
   const script=document.createElement('script');script.async=true;script.src='https://connect.facebook.net/en_US/fbevents.js';document.head.appendChild(script)}
  window.fbq?.('init',pixelId);window.fbq?.('track','PageView');
 },[pixelId,consented]);return null;
}
export function sendPixelPurchase(eventId:string,value:number){
 if(!/^zymerce_purchase_[a-f0-9]{32}$/.test(eventId)||!Number.isFinite(value)||value<=0)return;
 window.fbq?.('track','Purchase',{value,currency:'BDT'},{eventID:eventId});
}
