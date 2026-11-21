import { SupabaseClient } from '@supabase/supabase-js';

export interface PulseEvent {
  id: string;
  store_id: string;
  event_name: 'product_view' | 'search' | 'add_to_cart' | 'checkout_started' | 'order_paid' | 'refund' | string;
  session_id: string;
  customer_id?: string | null;
  idempotency_key?: string | null;
  url_path?: string | null;
  referrer?: string | null;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  properties: Record<string, unknown>;
  created_at: string;
}

export interface PulseDailyStore {
  id: string;
  store_id: string;
  date: string;
  visitors_count: number;
  sessions_count: number;
  product_views_count: number;
  add_to_cart_count: number;
  checkouts_started_count: number;
  orders_count: number;
  gross_sales_cents: number;
  discounts_cents: number;
  shipping_cents: number;
  taxes_cents: number;
  refunds_cents: number;
  net_sales_cents: number;
  estimated_cogs_cents: number;
  created_at: string;
  updated_at: string;
}

export interface PulseCostConfig {
  id: string;
  store_id: string;
  default_cogs_percent: number;
  shipping_cost_buffer_cents: number;
  created_at: string;
  updated_at: string;
}

export interface PulseFunnelStep {
  step: string;
  count: number;
  conversionPercent: number;
}

export class PulseService {
  constructor(private supabase: SupabaseClient) {}

  async trackEvent(params: {
    storeId: string;
    eventName: string;
    sessionId: string;
    customerId?: string;
    idempotencyKey?: string;
    urlPath?: string;
    referrer?: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
    properties?: Record<string, unknown>;
  }): Promise<{ success: boolean; eventId?: string; error?: string }> {
    if (!params.storeId) return { success: false, error: 'Store ID is required' };
    if (!params.eventName) return { success: false, error: 'Event name is required' };
    if (!params.sessionId) return { success: false, error: 'Session ID is required' };

    // Idempotency check
    if (params.idempotencyKey) {
      const { data: existing } = await this.supabase
        .from('pulse_events')
        .select('id')
        .eq('store_id', params.storeId)
        .eq('idempotency_key', params.idempotencyKey)
        .maybeSingle();

      if (existing) {
        return { success: true, eventId: existing.id };
      }
    }

    const { data, error } = await this.supabase
      .from('pulse_events')
      .insert({
        store_id: params.storeId,
        event_name: params.eventName,
        session_id: params.sessionId,
        customer_id: params.customerId || null,
        idempotency_key: params.idempotencyKey || null,
        url_path: params.urlPath || null,
        referrer: params.referrer || null,
        utm_source: params.utmSource || null,
        utm_medium: params.utmMedium || null,
        utm_campaign: params.utmCampaign || null,
        properties: params.properties || {},
      })
      .select('id')
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, eventId: data.id };
  }

  async recordOrderMetrics(params: {
    storeId: string;
    dateString?: string; // YYYY-MM-DD
    grossSalesCents: number;
    discountsCents?: number;
    shippingCents?: number;
    taxesCents?: number;
    refundsCents?: number;
    cogsPercent?: number;
  }): Promise<{ success: boolean; error?: string }> {
    if (!params.storeId) return { success: false, error: 'Store ID is required' };

    const date = params.dateString || new Date().toISOString().split('T')[0];
    const gross = Math.max(0, params.grossSalesCents || 0);
    const discounts = Math.max(0, params.discountsCents || 0);
    const shipping = Math.max(0, params.shippingCents || 0);
    const taxes = Math.max(0, params.taxesCents || 0);
    const refunds = Math.max(0, params.refundsCents || 0);

    // Net sales formula: Gross - Discounts - Refunds
    const net = Math.max(0, gross - discounts - refunds);
    const cogsPct = params.cogsPercent !== undefined ? params.cogsPercent : 30;
    const estCogs = Math.round((gross * cogsPct) / 100);

    const { data: existing } = await this.supabase
      .from('pulse_daily_store')
      .select('*')
      .eq('store_id', params.storeId)
      .eq('date', date)
      .maybeSingle();

    if (existing) {
      const { error: updateError } = await this.supabase
        .from('pulse_daily_store')
        .update({
          orders_count: existing.orders_count + 1,
          gross_sales_cents: Number(existing.gross_sales_cents) + gross,
          discounts_cents: Number(existing.discounts_cents) + discounts,
          shipping_cents: Number(existing.shipping_cents) + shipping,
          taxes_cents: Number(existing.taxes_cents) + taxes,
          refunds_cents: Number(existing.refunds_cents) + refunds,
          net_sales_cents: Number(existing.net_sales_cents) + net,
          estimated_cogs_cents: Number(existing.estimated_cogs_cents) + estCogs,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id);

      if (updateError) return { success: false, error: updateError.message };
    } else {
      const { error: insertError } = await this.supabase.from('pulse_daily_store').insert({
        store_id: params.storeId,
        date,
        orders_count: 1,
        gross_sales_cents: gross,
        discounts_cents: discounts,
        shipping_cents: shipping,
        taxes_cents: taxes,
        refunds_cents: refunds,
        net_sales_cents: net,
        estimated_cogs_cents: estCogs,
      });

      if (insertError) return { success: false, error: insertError.message };
    }

    return { success: true };
  }

  async getFinancialSummary(
    storeId: string,
    days: number = 30
  ): Promise<{
    success: boolean;
    summary: {
      grossSalesCents: number;
      discountsCents: number;
      shippingCents: number;
      taxesCents: number;
      refundsCents: number;
      netSalesCents: number;
      estimatedCogsCents: number;
      estimatedProfitCents: number;
      totalOrders: number;
      averageOrderValueCents: number;
    };
    dailyTrends: PulseDailyStore[];
    error?: string;
  }> {
    if (!storeId) {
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
        error: 'Store ID is required',
      };
    }

    const sinceDate = new Date(Date.now() - days * 86400 * 1000).toISOString().split('T')[0];

    const { data: rows, error } = await this.supabase
      .from('pulse_daily_store')
      .select('*')
      .eq('store_id', storeId)
      .gte('date', sinceDate)
      .order('date', { ascending: true });

    if (error) {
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
        error: error.message,
      };
    }

    const items = (rows || []) as PulseDailyStore[];
    let gross = 0;
    let discounts = 0;
    let shipping = 0;
    let taxes = 0;
    let refunds = 0;
    let net = 0;
    let cogs = 0;
    let orders = 0;

    for (const r of items) {
      gross += Number(r.gross_sales_cents || 0);
      discounts += Number(r.discounts_cents || 0);
      shipping += Number(r.shipping_cents || 0);
      taxes += Number(r.taxes_cents || 0);
      refunds += Number(r.refunds_cents || 0);
      net += Number(r.net_sales_cents || 0);
      cogs += Number(r.estimated_cogs_cents || 0);
      orders += Number(r.orders_count || 0);
    }

    const profit = Math.max(0, net - cogs);
    const aov = orders > 0 ? Math.round(gross / orders) : 0;

    return {
      success: true,
      summary: {
        grossSalesCents: gross,
        discountsCents: discounts,
        shippingCents: shipping,
        taxesCents: taxes,
        refundsCents: refunds,
        netSalesCents: net,
        estimatedCogsCents: cogs,
        estimatedProfitCents: profit,
        totalOrders: orders,
        averageOrderValueCents: aov,
      },
      dailyTrends: items,
    };
  }

  async getFunnel(
    storeId: string,
    days: number = 30
  ): Promise<{ success: boolean; funnel: PulseFunnelStep[]; error?: string }> {
    if (!storeId) return { success: false, funnel: [], error: 'Store ID is required' };

    const sinceDate = new Date(Date.now() - days * 86400 * 1000).toISOString();

    const { data: events, error } = await this.supabase
      .from('pulse_events')
      .select('event_name')
      .eq('store_id', storeId)
      .gte('created_at', sinceDate);

    if (error) return { success: false, funnel: [], error: error.message };

    const counts: Record<string, number> = {
      product_view: 0,
      add_to_cart: 0,
      checkout_started: 0,
      order_paid: 0,
    };

    for (const e of events || []) {
      if (counts[e.event_name] !== undefined) {
        counts[e.event_name]++;
      }
    }

    const pv = counts.product_view || 0;
    const atc = counts.add_to_cart || 0;
    const co = counts.checkout_started || 0;
    const op = counts.order_paid || 0;

    const funnel: PulseFunnelStep[] = [
      { step: 'Product Views', count: pv, conversionPercent: 100 },
      { step: 'Add to Cart', count: atc, conversionPercent: pv > 0 ? Math.round((atc / pv) * 100) : 0 },
      { step: 'Checkout Started', count: co, conversionPercent: atc > 0 ? Math.round((co / atc) * 100) : 0 },
      { step: 'Order Paid', count: op, conversionPercent: co > 0 ? Math.round((op / co) * 100) : 0 },
    ];

    return { success: true, funnel };
  }

  async recordAttribution(params: {
    storeId: string;
    orderId: string;
    sessionId: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
    referrer?: string;
  }): Promise<{ success: boolean; error?: string }> {
    if (!params.storeId || !params.orderId) {
      return { success: false, error: 'Store ID and Order ID are required' };
    }

    const { error } = await this.supabase.from('pulse_attribution_touches').insert([
      {
        store_id: params.storeId,
        order_id: params.orderId,
        session_id: params.sessionId,
        touch_type: 'last_touch',
        utm_source: params.utmSource || 'direct',
        utm_medium: params.utmMedium || 'none',
        utm_campaign: params.utmCampaign || 'organic',
        referrer: params.referrer || null,
      },
    ]);

    if (error) return { success: false, error: error.message };
    return { success: true };
  }

  async getAttributionSummary(
    storeId: string
  ): Promise<{ success: boolean; sources: Array<{ source: string; orderCount: number }>; error?: string }> {
    if (!storeId) return { success: false, sources: [], error: 'Store ID is required' };

    const { data, error } = await this.supabase
      .from('pulse_attribution_touches')
      .select('utm_source')
      .eq('store_id', storeId)
      .eq('touch_type', 'last_touch');

    if (error) return { success: false, sources: [], error: error.message };

    const map: Record<string, number> = {};
    for (const row of data || []) {
      const src = row.utm_source || 'direct';
      map[src] = (map[src] || 0) + 1;
    }

    const sources = Object.entries(map).map(([source, orderCount]) => ({ source, orderCount }));
    return { success: true, sources };
  }
}
