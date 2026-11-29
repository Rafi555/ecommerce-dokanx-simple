/** Consent-gated Meta attribution capture. Never persist a click identifier before consent. */
const FBP=/^fb\.1\.\d{8,18}\.\d{4,32}$/;
const FBC=/^fb\.1\.\d{8,18}\.[A-Za-z0-9_-]{4,200}$/;
const FBCLID=/^[A-Za-z0-9_-]{4,200}$/;
const KEY='zymerce-meta-fbc-session';
export function validMetaFbp(value:unknown):value is string{return typeof value==='string'&&FBP.test(value)}
export function validMetaFbc(value:unknown):value is string{return typeof value==='string'&&FBC.test(value)}
export function metaClickId(value:unknown):value is string{return typeof value==='string'&&FBCLID.test(value)}
function cookie(name:string){try{const found=document.cookie.split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='));return found?decodeURIComponent(found.slice(name.length+1)):''}catch{return ''}}
/** Call after consent, while the landing URL still contains fbclid. */
export function rememberMetaClick(){
 if(typeof window==='undefined')return;
 try{const click=new URL(window.location.href).searchParams.get('fbclid');if(!metaClickId(click))return;
  const existing=cookie('_fbc');if(validMetaFbc(existing))return;
  const fbc=`fb.1.${Date.now()}.${click}`;if(validMetaFbc(fbc))window.sessionStorage.setItem(KEY,fbc);
 }catch{/* Restricted browser storage must not block shopping. */}
}
export function readMetaAttribution(consented:boolean){
 if(!consented||typeof window==='undefined')return {fbp:'',fbc:''};
 rememberMetaClick();const browserId=cookie('_fbp'),clickCookie=cookie('_fbc');let saved='';
 try{saved=window.sessionStorage.getItem(KEY)||''}catch{}
 return {fbp:validMetaFbp(browserId)?browserId:'',fbc:validMetaFbc(clickCookie)?clickCookie:validMetaFbc(saved)?saved:''};
}
