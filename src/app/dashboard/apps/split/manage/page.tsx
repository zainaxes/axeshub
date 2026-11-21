import { redirect } from 'next/navigation';
import { getCurrentStoreContext, getStoreAndClient } from '@/lib/current-store';
import { AppMarketService } from '@/lib/apps/service';
import { SplitService } from '@/lib/apps/split/service';
import { SplitView } from '../split-view';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Split — Storefront A/B Testing | Axes Hub',
  description: 'Controlled experiments, deterministic visitor variant assignment, and conversion reporting.',
};

export const dynamic = 'force-dynamic';

export default async function SplitManagePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect('/login');
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect('/dashboard/admin/stores');

  const { storeId, client } = await getStoreAndClient();
  const appMarket = new AppMarketService(client);
  const isInstalled = await appMarket.isAppInstalled(storeId, 'split');

  if (!isInstalled) {
    redirect('/dashboard/apps/split');
  }

  const service = new SplitService(client);
  const expsRes = await service.listExperiments(storeId);
  const experiments = expsRes.experiments || [];

  let initialResults = null;
  if (experiments.length > 0) {
    const res = await service.getExperimentResults(storeId, experiments[0].id);
    if (res.success) {
      initialResults = res.results;
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      <SplitView
        storeId={storeId}
        initialExperiments={experiments}
        initialResults={initialResults}
      />
    </div>
  );
}
