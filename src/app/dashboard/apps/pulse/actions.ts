'use server';

import { createClient } from '@/lib/supabase/server';
import { PulseService } from '@/lib/apps/pulse/service';

export async function getPulseFinancialSummaryAction(storeId: string, days: number = 30) {
  try {
    const supabase = await createClient();
    const service = new PulseService(supabase);
    return await service.getFinancialSummary(storeId, days);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return {
      success: false,
      summary: {
        grossSalesCents: 0,
        discountsCents: 0,
        shippingCents: 0,
        taxesCents: 0,
        refundsCents: 0,
        netSalesCents: 0,
        estimatedCogsCents: 0,
        estimatedProfitCents: 0,
        totalOrders: 0,
        averageOrderValueCents: 0,
      },
      dailyTrends: [],
      error: msg,
    };
  }
}

export async function getPulseFunnelAction(storeId: string, days: number = 30) {
  try {
    const supabase = await createClient();
    const service = new PulseService(supabase);
    return await service.getFunnel(storeId, days);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return { success: false, funnel: [], error: msg };
  }
}

export async function getPulseAttributionAction(storeId: string) {
  try {
    const supabase = await createClient();
    const service = new PulseService(supabase);
    return await service.getAttributionSummary(storeId);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return { success: false, sources: [], error: msg };
  }
}

export async function recordPulseOrderMetricsAction(params: {
  storeId: string;
  grossSalesCents: number;
  discountsCents?: number;
  shippingCents?: number;
  taxesCents?: number;
  refundsCents?: number;
  cogsPercent?: number;
}) {
  try {
    const supabase = await createClient();
    const service = new PulseService(supabase);
    return await service.recordOrderMetrics(params);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return { success: false, error: msg };
  }
}
