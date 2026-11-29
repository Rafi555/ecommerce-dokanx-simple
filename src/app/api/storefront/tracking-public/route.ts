import {NextResponse} from 'next/server';
import {getMetaPublic} from '@/server/storefront-tracking';
export const runtime='nodejs';export const dynamic='force-dynamic';
/** Phase 1: only the existing /shop storefront can emit browser events. Multi-domain isolation comes in Phase 2. */
export async function GET(){try{const s=await getMetaPublic('default');return NextResponse.json({ok:true,pixelId:s.browserEnabled?s.pixelId:'',enabled:s.browserEnabled,capiEnabled:s.capiEnabled},{headers:{'Cache-Control':'no-store'}})}catch{return NextResponse.json({ok:false,enabled:false},{status:503})}}
