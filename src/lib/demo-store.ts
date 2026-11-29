import {initialData} from './seed';
import type {DemoState} from './types';
/**
 * Milestone 1 deliberately uses browser-local demo data, not the production JSON store.
 * Milestone 2 replaces these mutations with JSON-backed application services.
 * localStorage is only suitable for an interactive UI demo and must not be treated as authoritative business storage.
 */
const KEY='zymerce-simple-m1-demo';
export function loadDemo():DemoState { if(typeof window==='undefined')return structuredClone(initialData);try{const raw=window.localStorage.getItem(KEY);return raw?JSON.parse(raw) as DemoState:structuredClone(initialData)}catch{return structuredClone(initialData)} }
export function persistDemo(value:DemoState){if(typeof window!=='undefined')try{window.localStorage.setItem(KEY,JSON.stringify(value))}catch{}}
export function resetDemo(){if(typeof window!=='undefined')window.localStorage.removeItem(KEY);return structuredClone(initialData)}
export function exportCSV(filename:string,rows:(string|number)[][]){
 const csv='\uFEFF'+rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 const anchor=document.createElement('a');anchor.href=url;anchor.download=filename;anchor.click();URL.revokeObjectURL(url);
}
