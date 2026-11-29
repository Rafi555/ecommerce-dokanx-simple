import type { Metadata } from 'next';
import './globals.css';
import './orders-workspace.css';
import '@/components/commerce/orders-v3.css';
export const metadata: Metadata = { title:'Zymerce Simple — ব্যবসা সহজ বাংলায়', description:'Bangla-first ecommerce management UI | Mobile-first Bangla storefront and commerce platform' };
export default function RootLayout({children}:{children:React.ReactNode}) {return <html lang="bn"><body>{children}</body></html>}
