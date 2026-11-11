import { redirect } from 'next/navigation';

export default function PolarisUpgradeRedirect() {
  redirect('/dashboard/products');
}
