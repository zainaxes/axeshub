import { redirect } from 'next/navigation';
import { getCurrentStoreContext, getStoreAndClient } from '@/lib/current-store';
import { AppMarketService } from '@/lib/apps/service';
import { DeskService } from '@/lib/apps/desk/service';
import { DeskView } from '../desk-view';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Desk — Customer Support Tickets | Axes Hub',
  description: 'Manage support ticket inbox, triage, SLAs, canned responses, and customer conversations.',
};

export const dynamic = 'force-dynamic';

export default async function DeskManagePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect('/login');
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect('/dashboard/admin/stores');

  const { storeId, client } = await getStoreAndClient();
  const appMarket = new AppMarketService(client);
  const isInstalled = await appMarket.isAppInstalled(storeId, 'desk');

  if (!isInstalled) {
    redirect('/dashboard/apps/desk');
  }

  const service = new DeskService(client);
  const [ticketsRes, cannedRes] = await Promise.all([
    service.getTickets(storeId),
    service.listCannedReplies(storeId),
  ]);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      <DeskView
        storeId={storeId}
        initialTickets={ticketsRes.tickets || []}
        initialCannedReplies={cannedRes.replies || []}
      />
    </div>
  );
}
