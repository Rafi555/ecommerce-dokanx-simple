import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title:'Zymerce Simple — ব্যবসা সহজ বাংলায়', description:'Bangla-first ecommerce management UI | Milestone 1 demo' };
export default function RootLayout({children}:{children:React.ReactNode}) {return <html lang="bn"><body>{children}</body></html>}
