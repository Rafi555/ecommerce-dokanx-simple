export type CartItem={id:string;name:string;sku:string;price:number;quantity:number;imageUrl?:string;available:number};
export const CART_KEY='zymerce-storefront-cart-v1';
export function cartTotal(items:CartItem[]){return items.reduce((s,i)=>s+i.price*i.quantity,0)}
export function money(amountInPoisha:number){return '৳'+(amountInPoisha/100).toLocaleString('en-BD',{maximumFractionDigits:2})}
export function readCart():CartItem[]{if(typeof window==='undefined')return [];try{const x=JSON.parse(localStorage.getItem(CART_KEY)||'[]');return Array.isArray(x)?x:[]}catch{return []}}
export function writeCart(items:CartItem[]){if(typeof window!=='undefined'){localStorage.setItem(CART_KEY,JSON.stringify(items));window.dispatchEvent(new Event('zymerce-cart-change'))}}
export function addCart(item:CartItem){const cart=readCart();const old=cart.find(c=>c.id===item.id);if(old)old.quantity=Math.min(item.available,old.quantity+item.quantity);else cart.push({...item,quantity:Math.min(item.quantity,item.available)});writeCart(cart)}
