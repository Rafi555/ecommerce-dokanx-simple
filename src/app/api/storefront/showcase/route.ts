import {NextResponse} from 'next/server';
import {getCommerce,mutateCommerce} from '@/commerce/storage';
import {getTheme} from '@/storefront/themes';
import {showcaseItems} from '@/storefront/showcase';
export const runtime='nodejs';
/** Local-only demo fixtures. This endpoint must never be enabled on the public production store. */
export async function POST(){if(process.env.NODE_ENV==='production'||process.env.COMMERCE_DEMO_ACCESS!=='enabled')return NextResponse.json({ok:false,error:'Demo fixture seeding disabled'},{status:403});let db=await getCommerce();let added=0;for(const [themeId,sku,name,price,cost,imageId] of showcaseItems){if(db.products.some(p=>p.sku===sku))continue;const t=getTheme(themeId);const result=await mutateCommerce({type:'product.create',requestId:`showcase-${sku}`,payload:{sku,name,category:t.bn,price,cost,onHand:24,reorderAt:5,published:true,imageUrl:`https://images.unsplash.com/${imageId}?auto=format&fit=crop&w=650&q=82`}});db=result.db;added++}return NextResponse.json({ok:true,added,total:showcaseItems.length})}
