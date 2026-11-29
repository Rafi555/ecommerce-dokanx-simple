import {redirect} from 'next/navigation';
import {currentOwner} from '@/server/auth';
import '@/app/studio.css';
export default async function Layout({children}:{children:React.ReactNode}){if(process.env.NODE_ENV==='production'&&!(await currentOwner()))redirect('/admin/login');return children}
