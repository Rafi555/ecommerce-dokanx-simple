import {redirect} from 'next/navigation';
import {currentOwner} from '@/server/auth';
import AdminApp from '@/components/AdminApp';
export default async function AdminHome(){if(process.env.NODE_ENV==='production'&&!(await currentOwner()))redirect('/admin/login');return <AdminApp/>}
