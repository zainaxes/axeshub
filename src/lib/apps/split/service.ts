import { SupabaseClient } from '@supabase/supabase-js';

export interface SplitExperiment {
  id: string;
  store_id: string;
  name: string;
  hypothesis?: string | null;
  target_page_type: 'home' | 'product' | 'cart' | 'custom';
  target_path?: string | null;
  status: 'draft' | 'running' | 'paused' | 'completed';
  primary_metric: 'conversion_rate' | 'add_to_cart' | 'aov';
  traffic_allocation_percent: number;
  winner_variant_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SplitVariant {
  id: string;
  store_id: string;
  experiment_id: string;
  variant_key: string;
  name: string;
  traffic_weight: number;
  payload: Record<string, unknown>;
  created_at: string;
}

export interface VariantStats {
  variantId: string;
  variantKey: string;
  name: string;
  trafficWeight: number;
  exposures: number;
  conversions: number;
  conversionRatePercent: number;
  revenueCents: number;
  averageValueCents: number;
}

export interface ExperimentResults {
  experiment: SplitExperiment;
  variants: VariantStats[];
  totalExposures: number;
  totalConversions: number;
  srmWarning: boolean; // Sample Ratio Mismatch warning
  statisticallySignificant: boolean;
  confidencePercent: number;
  recommendedWinner?: string;
}

export class SplitService {
  constructor(private supabase: SupabaseClient) {}

  /**
   * Deterministic 0..99 hash for stable bucket assignment
   */
  hashVisitor(visitorId: string, experimentId: string): number {
    const key = `${experimentId}:${visitorId}`;
    let hash = 0;
    for (let i = 0; i < key.length; i++) {
      hash = (hash << 5) - hash + key.charCodeAt(i);
      hash |= 0; // Convert to 32bit integer
    }
    return Math.abs(hash) % 100;
  }

  async createExperiment(params: {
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
  }): Promise<{ success: boolean; experiment?: SplitExperiment; error?: string }> {
    if (!params.storeId) return { success: false, error: 'Store ID is required' };
    if (!params.name?.trim()) return { success: false, error: 'Experiment name is required' };
    if (!params.variants || params.variants.length < 2) {
      return { success: false, error: 'At least 2 variants (Control and Variant) are required' };
    }

    const { data: exp, error: expError } = await this.supabase
      .from('split_experiments')
      .insert({
        store_id: params.storeId,
        name: params.name.trim(),
        hypothesis: params.hypothesis?.trim() || null,
        target_page_type: params.targetPageType || 'home',
        target_path: params.targetPath || null,
        primary_metric: params.primaryMetric || 'conversion_rate',
        traffic_allocation_percent: params.trafficAllocationPercent || 100,
        status: 'draft',
      })
      .select()
      .single();

    if (expError || !exp) {
      return { success: false, error: expError?.message || 'Failed to create experiment' };
    }

    // Insert variants
    const variantRows = params.variants.map((v) => ({
      store_id: params.storeId,
      experiment_id: exp.id,
      variant_key: v.variantKey.trim().toLowerCase(),
      name: v.name.trim(),
      traffic_weight: v.trafficWeight || 50,
      payload: v.payload || {},
    }));

    const { error: varError } = await this.supabase.from('split_variants').insert(variantRows);
    if (varError) {
      return { success: false, error: varError.message };
    }

    return { success: true, experiment: exp as SplitExperiment };
  }

  async assignVariant(params: {
    storeId: string;
    experimentId: string;
    visitorId: string;
    customerId?: string;
  }): Promise<{
    success: boolean;
    variant?: SplitVariant;
    inExperiment: boolean;
    error?: string;
  }> {
    if (!params.storeId || !params.experimentId || !params.visitorId) {
      return { success: false, inExperiment: false, error: 'Missing parameters' };
    }

    // 1. Fetch experiment
    const { data: exp, error: expError } = await this.supabase
      .from('split_experiments')
      .select('*')
      .eq('store_id', params.storeId)
      .eq('id', params.experimentId)
      .single();

    if (expError || !exp) {
      return { success: false, inExperiment: false, error: 'Experiment not found' };
    }

    // If not running, do not assign or assign control
    const { data: variants } = await this.supabase
      .from('split_variants')
      .select('*')
      .eq('experiment_id', params.experimentId);

    const variantList = (variants || []) as SplitVariant[];
    const controlVariant = variantList.find((v) => v.variant_key === 'control') || variantList[0];

    if (exp.status !== 'running') {
      return { success: true, variant: controlVariant, inExperiment: false };
    }

    // 2. Check existing assignment (Idempotency)
    const { data: existingAssignment } = await this.supabase
      .from('split_assignments')
      .select('variant_id')
      .eq('experiment_id', params.experimentId)
      .eq('visitor_id', params.visitorId)
      .maybeSingle();

    if (existingAssignment) {
      const assigned = variantList.find((v) => v.id === existingAssignment.variant_id);
      return { success: true, variant: assigned || controlVariant, inExperiment: true };
    }

    // 3. Traffic allocation check
    const bucket = this.hashVisitor(params.visitorId, params.experimentId);
    if (bucket >= exp.traffic_allocation_percent) {
      // Excluded from experiment, serve control
      return { success: true, variant: controlVariant, inExperiment: false };
    }

    // 4. Variant split by weight
    let totalWeight = 0;
    for (const v of variantList) totalWeight += v.traffic_weight;

    const scaledBucket = (bucket / exp.traffic_allocation_percent) * totalWeight;
    let accumulated = 0;
    let selectedVariant = controlVariant;

    for (const v of variantList) {
      accumulated += v.traffic_weight;
      if (scaledBucket < accumulated) {
        selectedVariant = v;
        break;
      }
    }

    // 5. Persist assignment
    await this.supabase.from('split_assignments').insert({
      store_id: params.storeId,
      experiment_id: params.experimentId,
      variant_id: selectedVariant.id,
      visitor_id: params.visitorId,
      customer_id: params.customerId || null,
    });

    return { success: true, variant: selectedVariant, inExperiment: true };
  }

  async recordConversion(params: {
    storeId: string;
    experimentId: string;
    visitorId: string;
    goalName: string;
    valueCents?: number;
    orderId?: string;
  }): Promise<{ success: boolean; error?: string }> {
    if (!params.storeId || !params.experimentId || !params.visitorId) {
      return { success: false, error: 'Missing parameters' };
    }

    // Lookup visitor assignment
    const { data: assignment } = await this.supabase
      .from('split_assignments')
      .select('variant_id')
      .eq('experiment_id', params.experimentId)
      .eq('visitor_id', params.visitorId)
      .maybeSingle();

    if (!assignment) {
      return { success: false, error: 'Visitor not enrolled in experiment' };
    }

    const { error } = await this.supabase.from('split_conversions').insert({
      store_id: params.storeId,
      experiment_id: params.experimentId,
      variant_id: assignment.variant_id,
      visitor_id: params.visitorId,
      goal_name: params.goalName,
      value_cents: params.valueCents || 0,
      order_id: params.orderId || null,
    });

    if (error) return { success: false, error: error.message };
    return { success: true };
  }

  async getExperimentResults(
    storeId: string,
    experimentId: string
  ): Promise<{ success: boolean; results?: ExperimentResults; error?: string }> {
    if (!storeId || !experimentId) return { success: false, error: 'Missing parameters' };

    const { data: exp } = await this.supabase
      .from('split_experiments')
      .select('*')
      .eq('store_id', storeId)
      .eq('id', experimentId)
      .single();

    if (!exp) return { success: false, error: 'Experiment not found' };

    const { data: variants } = await this.supabase
      .from('split_variants')
      .select('*')
      .eq('experiment_id', experimentId);

    const variantList = (variants || []) as SplitVariant[];

    // Fetch assignments
    const { data: assignments } = await this.supabase
      .from('split_assignments')
      .select('variant_id')
      .eq('experiment_id', experimentId);

    // Fetch conversions
    const { data: conversions } = await this.supabase
      .from('split_conversions')
      .select('variant_id, value_cents')
      .eq('experiment_id', experimentId);

    const assignList = assignments || [];
    const convList = conversions || [];

    const stats: VariantStats[] = variantList.map((v) => {
      const vAssignments = assignList.filter((a) => a.variant_id === v.id);
      const vConversions = convList.filter((c) => c.variant_id === v.id);
      const exposures = vAssignments.length;
      const count = vConversions.length;
      const cr = exposures > 0 ? (count / exposures) * 100 : 0;
      const rev = vConversions.reduce((sum, c) => sum + Number(c.value_cents || 0), 0);
      const aov = count > 0 ? Math.round(rev / count) : 0;

      return {
        variantId: v.id,
        variantKey: v.variant_key,
        name: v.name,
        trafficWeight: v.traffic_weight,
        exposures,
        conversions: count,
        conversionRatePercent: Math.round(cr * 10) / 10,
        revenueCents: rev,
        averageValueCents: aov,
      };
    });

    const totalExposures = assignList.length;
    const totalConversions = convList.length;

    // Sample Ratio Mismatch (SRM) check
    // If we have at least 100 total exposures and 2 variants with 50/50 target, check if divergence is severe
    let srmWarning = false;
    if (stats.length === 2 && totalExposures >= 100) {
      const totalWeight = stats[0].trafficWeight + stats[1].trafficWeight;
      const expectedA = (stats[0].trafficWeight / totalWeight) * totalExposures;
      const expectedB = (stats[1].trafficWeight / totalWeight) * totalExposures;

      const chiSquare =
        Math.pow(stats[0].exposures - expectedA, 2) / expectedA +
        Math.pow(stats[1].exposures - expectedB, 2) / expectedB;

      // Chi-square > 10.83 corresponds to p < 0.001 with 1 DF
      if (chiSquare > 10.83) {
        srmWarning = true;
      }
    }

    // Statistical significance: two-proportion z-test if 2 variants
    let statisticallySignificant = false;
    let confidencePercent = 50;
    let recommendedWinner: string | undefined = undefined;

    if (stats.length === 2 && stats[0].exposures >= 30 && stats[1].exposures >= 30) {
      const p1 = stats[0].conversions / stats[0].exposures;
      const p2 = stats[1].conversions / stats[1].exposures;
      const pooled = (stats[0].conversions + stats[1].conversions) / (stats[0].exposures + stats[1].exposures);

      if (pooled > 0 && pooled < 1) {
        const se = Math.sqrt(pooled * (1 - pooled) * (1 / stats[0].exposures + 1 / stats[1].exposures));
        const z = Math.abs(p1 - p2) / se;

        if (z >= 1.96) {
          statisticallySignificant = true;
          confidencePercent = 95;
          recommendedWinner = p2 > p1 ? stats[1].name : stats[0].name;
        } else if (z >= 1.64) {
          confidencePercent = 90;
        }
      }
    }

    return {
      success: true,
      results: {
        experiment: exp as SplitExperiment,
        variants: stats,
        totalExposures,
        totalConversions,
        srmWarning,
        statisticallySignificant,
        confidencePercent,
        recommendedWinner,
      },
    };
  }

  async listExperiments(storeId: string): Promise<{ success: boolean; experiments: SplitExperiment[]; error?: string }> {
    if (!storeId) return { success: false, experiments: [], error: 'Store ID is required' };

    const { data, error } = await this.supabase
      .from('split_experiments')
      .select('*')
      .eq('store_id', storeId)
      .order('created_at', { ascending: false });

    if (error) return { success: false, experiments: [], error: error.message };
    return { success: true, experiments: (data || []) as SplitExperiment[] };
  }

  async updateExperimentStatus(
    storeId: string,
    experimentId: string,
    status: 'draft' | 'running' | 'paused' | 'completed'
  ): Promise<{ success: boolean; error?: string }> {
    if (!storeId || !experimentId) return { success: false, error: 'Missing parameters' };

    const { error } = await this.supabase
      .from('split_experiments')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('store_id', storeId)
      .eq('id', experimentId);

    if (error) return { success: false, error: error.message };
    return { success: true };
  }
}
