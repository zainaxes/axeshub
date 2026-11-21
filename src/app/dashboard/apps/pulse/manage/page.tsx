import { redirect } from 'next/navigation';
import { getCurrentStoreContext, getStoreAndClient } from '@/lib/current-store';
import { AppMarketService } from '@/lib/apps/service';
import { PulseService } from '@/lib/apps/pulse/service';
import { PulseView } from '../pulse-view';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Pulse — Advanced Store Analytics | Axes Hub',
  description: 'Advanced financial breakdown, canonical conversion funnel, and modelled channel attribution.',
};

export const dynamic = 'force-dynamic';

export default async function PulseManagePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect('/login');
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect('/dashboard/admin/stores');

  const { storeId, client } = await getStoreAndClient();
  const appMarket = new AppMarketService(client);
  const isInstalled = await appMarket.isAppInstalled(storeId, 'pulse');

  if (!isInstalled) {
    redirect('/dashboard/apps/pulse');
  }

  const service = new PulseService(client);
  const [finRes, funRes, attrRes] = await Promise.all([
    service.getFinancialSummary(storeId, 30),
    service.getFunnel(storeId, 30),
    service.getAttributionSummary(storeId),
  ]);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      <PulseView
        storeId={storeId}
        initialSummary={finRes.summary}
        initialFunnel={funRes.funnel}
        initialAttribution={attrRes.sources || []}
      />
    </div>
  );
}
