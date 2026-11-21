'use server';

import { createClient } from '@/lib/supabase/server';
import { SplitService } from '@/lib/apps/split/service';

export async function listSplitExperimentsAction(storeId: string) {
  try {
    const supabase = await createClient();
    const service = new SplitService(supabase);
    return await service.listExperiments(storeId);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return { success: false, experiments: [], error: msg };
  }
}

export async function createSplitExperimentAction(params: {
  storeId: string;
  name: string;
  hypothesis?: string;
  targetPageType?: 'home' | 'product' | 'cart' | 'custom';
  targetPath?: string;
  primaryMetric?: 'conversion_rate' | 'add_to_cart' | 'aov';
  trafficAllocationPercent?: number;
  variants: Array<{
    variantKey: string;
    name: string;
    trafficWeight: number;
    payload?: Record<string, unknown>;
  }>;
}) {
  try {
    const supabase = await createClient();
    const service = new SplitService(supabase);
    return await service.createExperiment(params);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return { success: false, error: msg };
  }
}

export async function getSplitExperimentResultsAction(storeId: string, experimentId: string) {
  try {
    const supabase = await createClient();
    const service = new SplitService(supabase);
    return await service.getExperimentResults(storeId, experimentId);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return { success: false, error: msg };
  }
}

export async function updateSplitExperimentStatusAction(
  storeId: string,
  experimentId: string,
  status: 'draft' | 'running' | 'paused' | 'completed'
) {
  try {
    const supabase = await createClient();
    const service = new SplitService(supabase);
    return await service.updateExperimentStatus(storeId, experimentId, status);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return { success: false, error: msg };
  }
}
