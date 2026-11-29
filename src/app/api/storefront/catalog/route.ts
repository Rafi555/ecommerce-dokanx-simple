import {NextResponse} from 'next/server';
import {getCommerce} from '@/commerce/storage';
export const runtime='nodejs';export const dynamic='force-dynamic';
/** Public catalog whitelist: never expose purchase cost, customer identities or accounting state. */
export async function GET(){try{const db=await getCommerce();return NextResponse.json({ok:true,products:db.products.filter(p=>p.published).map(p=>({id:p.id,sku:p.sku,name:p.name,category:p.category,price:p.price,imageUrl:p.imageUrl,description:p.description,available:Math.max(0,p.onHand-p.reserved),attributes:p.attributes})),bundles:db.bundles.filter(b=>b.active).map(b=>({id:b.id,sku:b.sku,name:b.name,price:b.price,available:Math.max(0,Math.min(...b.components.map(c=>{const p=db.products.find(p=>p.id===c.itemId);return p?Math.floor((p.onHand-p.reserved)/c.quantity):0})))}))},{headers:{'Cache-Control':'no-store'}})}catch{return NextResponse.json({ok:false,error:'Catalog unavailable'},{status:503})}}
