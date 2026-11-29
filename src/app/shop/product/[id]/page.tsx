import StorefrontApp from '@/components/storefront/StorefrontApp';
export default async function Product({params}:{params:Promise<{id:string}>}){const {id}=await params;return <StorefrontApp view="product" productId={id}/>}
