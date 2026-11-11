import { redirect } from 'next/navigation';

export default function ShopifyPreviewRedirect() {
  redirect('/dashboard/products');
}
