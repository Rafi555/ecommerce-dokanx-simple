import 'server-only';
import {randomUUID} from 'node:crypto';
import {readDocument,writeDocument} from './document-store';
import {getAllThemes} from '@/storefront/themes';

export type MerchantStorefront={id:string;name:string;themeId:string;requestedDomain:string;domainStatus:'unconfigured'|'pending';productIds:string[];active:boolean;createdAt:string;updatedAt:string};
const FILE='merchant-storefronts-v1.json',DOC='merchant-storefronts-v1';
const defaultStore=():MerchantStorefront=>({id:'default',name:'Main Store',themeId:'fashion',requestedDomain:'',domainStatus:'unconfigured',productIds:[],active:true,createdAt:new Date(0).toISOString(),updatedAt:new Date(0).toISOString()});
export async function listStorefronts():Promise<MerchantStorefront[]>{const saved=await readDocument<MerchantStorefront[]>(FILE,DOC);if(Array.isArray(saved)&&saved.length)return saved;const appearance=await readDocument<{themeId?:string;storeName?:string}>('storefront-appearance.json','appearance');const initial=defaultStore();if(appearance?.themeId&&getAllThemes().some(t=>t.id===appearance.themeId))initial.themeId=appearance.themeId;if(appearance?.storeName)initial.name=appearance.storeName;return [initial]}
export function validDomain(input:string){const s=input.trim().toLowerCase();if(!s)return '';if(s.length>253||! /^(?=.{1,253}$)(?!-)[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(s)||s.includes('..')||s.split('.').some(x=>x.length>63||x.startsWith('-')||x.endsWith('-'))||s.endsWith('.local')||s.endsWith('.localhost'))throw Error('Enter a valid public domain name');return s}
export function validateStorefront(input:Record<string,unknown>,existing:MerchantStorefront[],current?:MerchantStorefront):MerchantStorefront{
 const name=String(input.name||'').trim();if(name.length<2||name.length>100)throw Error('Storefront name must be 2–100 characters');
 const themeId=String(input.themeId||'');if(!getAllThemes().some(t=>t.id===themeId))throw Error('Unknown storefront theme');
 const requestedDomain=validDomain(String(input.requestedDomain||''));if(requestedDomain&&existing.some(s=>s.id!==current?.id&&s.requestedDomain===requestedDomain))throw Error('Domain is assigned to another storefront');
 const products=input.productIds;if(!Array.isArray(products)||products.length>10000||products.some(x=>typeof x!=='string'||x.length>100))throw Error('Invalid product assignment');
 return {id:current?.id||randomUUID(),name,themeId,requestedDomain,domainStatus:requestedDomain?'pending':'unconfigured',productIds:[...new Set(products as string[])],active:input.active!==false,createdAt:current?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};
}
export async function saveStorefronts(stores:MerchantStorefront[]){await writeDocument(FILE,DOC,stores)}
