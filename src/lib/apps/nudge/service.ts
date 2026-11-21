import { SupabaseClient } from "@supabase/supabase-js";

export type WidgetType =
  | "free_shipping_bar"
  | "sticky_add_to_cart"
  | "stock_counter"
  | "size_guide"
  | "trust_badges"
  | "announcement_strip";

export type TargetDevice = "all" | "mobile" | "desktop";
export type TargetPages = "all" | "product_only" | "cart_only";

export interface ConversionWidget {
  id: string;
  store_id: string;
  widget_type: WidgetType;
  title: string;
  settings: Record<string, any>;
  is_enabled: boolean;
  target_device: TargetDevice;
  target_pages: TargetPages;
  created_at: string;
  updated_at: string;
}

export interface SizeGuide {
  id: string;
  store_id: string;
  title: string;
  columns: string[];
  rows: Array<Record<string, string>>;
  created_at: string;
  updated_at: string;
}

export interface ShippingThresholdResult {
  thresholdCents: number;
  currentCents: number;
  remainingCents: number;
  progressPercent: number;
  isUnlocked: boolean;
  message: string;
}

export interface StockStatusResult {
  productId: string;
  variantId?: string | null;
  inventoryQuantity: number;
  isLowStock: boolean;
  message: string | null;
}

export interface NudgeAnalytics {
  activeWidgetsCount: number;
  totalImpressions: number;
  totalInteractions: number;
  interactionRate: number;
}

export class NudgeService {
  constructor(private supabase: SupabaseClient) {}

  /**
   * List conversion widgets for a store
   */
  async getWidgets(storeId: string): Promise<ConversionWidget[]> {
    const { data, error } = await this.supabase
      .from("conversion_widgets")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return (data || []) as ConversionWidget[];
  }

  /**
   * Create or initialize a conversion widget
   */
  async createWidget(
    storeId: string,
    params: {
      widget_type: WidgetType;
      title: string;
      settings?: Record<string, any>;
      is_enabled?: boolean;
      target_device?: TargetDevice;
      target_pages?: TargetPages;
    }
  ): Promise<ConversionWidget> {
    const { data, error } = await this.supabase
      .from("conversion_widgets")
      .insert({
        store_id: storeId,
        widget_type: params.widget_type,
        title: params.title,
        settings: params.settings || {},
        is_enabled: params.is_enabled ?? true,
        target_device: params.target_device || "all",
        target_pages: params.target_pages || "all",
      })
      .select()
      .single();

    if (error) throw error;
    return data as ConversionWidget;
  }

  /**
   * Update widget settings
   */
  async updateWidget(
    storeId: string,
    widgetId: string,
    updates: Partial<ConversionWidget>
  ): Promise<ConversionWidget> {
    const { data, error } = await this.supabase
      .from("conversion_widgets")
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq("store_id", storeId)
      .eq("id", widgetId)
      .select()
      .single();

    if (error) throw error;
    return data as ConversionWidget;
  }

  /**
   * Delete conversion widget
   */
  async deleteWidget(storeId: string, widgetId: string): Promise<void> {
    const { error } = await this.supabase
      .from("conversion_widgets")
      .delete()
      .eq("store_id", storeId)
      .eq("id", widgetId);

    if (error) throw error;
  }

  /**
   * Size Guides CRUD
   */
  async getSizeGuides(storeId: string): Promise<SizeGuide[]> {
    const { data, error } = await this.supabase
      .from("size_guides")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return (data || []) as SizeGuide[];
  }

  async createSizeGuide(
    storeId: string,
    params: {
      title: string;
      columns: string[];
      rows: Array<Record<string, string>>;
    }
  ): Promise<SizeGuide> {
    const { data, error } = await this.supabase
      .from("size_guides")
      .insert({
        store_id: storeId,
        title: params.title,
        columns: params.columns,
        rows: params.rows,
      })
      .select()
      .single();

    if (error) throw error;
    return data as SizeGuide;
  }

  /**
   * Server-authoritative Free Shipping Progress calculation
   * Prevents client manipulation and operates strictly on integer cents.
   */
  async calculateShippingThreshold(
    storeId: string,
    currentCartCents: number
  ): Promise<ShippingThresholdResult> {
    const { data: widget } = await this.supabase
      .from("conversion_widgets")
      .select("settings, is_enabled")
      .eq("store_id", storeId)
      .eq("widget_type", "free_shipping_bar")
      .eq("is_enabled", true)
      .maybeSingle();

    // Default threshold is $75.00 (7500 cents) if not customized
    const thresholdCents = widget?.settings?.threshold_cents || 7500;
    const remainingCents = Math.max(0, thresholdCents - currentCartCents);
    const progressPercent = Math.min(100, Math.round((currentCartCents / thresholdCents) * 100));
    const isUnlocked = currentCartCents >= thresholdCents;

    let message = "";
    if (isUnlocked) {
      message = "You have unlocked Free Standard Shipping!";
    } else {
      const formattedDiff = `$${(remainingCents / 100).toFixed(2)}`;
      message = `Add ${formattedDiff} more to get Free Shipping!`;
    }

    return {
      thresholdCents,
      currentCents: currentCartCents,
      remainingCents,
      progressPercent,
      isUnlocked,
      message,
    };
  }

  /**
   * Real stock urgency calculation — NO fake scarcity timers or manufactured counts.
   * Only returns an alert if genuine remaining inventory is <= low_stock_threshold.
   */
  async evaluateStockStatus(
    storeId: string,
    productId: string,
    variantId?: string | null
  ): Promise<StockStatusResult> {
    const { data: widget } = await this.supabase
      .from("conversion_widgets")
      .select("settings, is_enabled")
      .eq("store_id", storeId)
      .eq("widget_type", "stock_counter")
      .eq("is_enabled", true)
      .maybeSingle();

    const lowStockThreshold = widget?.settings?.low_stock_threshold || 5;

    let inventoryQuantity = 0;

    if (variantId) {
      const { data: variant } = await this.supabase
        .from("product_variants")
        .select("inventory_quantity")
        .eq("id", variantId)
        .maybeSingle();

      inventoryQuantity = variant?.inventory_quantity || 0;
    } else {
      const { data: product } = await this.supabase
        .from("products")
        .select("inventory_quantity")
        .eq("id", productId)
        .eq("store_id", storeId)
        .maybeSingle();

      inventoryQuantity = product?.inventory_quantity || 0;
    }

    const isLowStock = inventoryQuantity > 0 && inventoryQuantity <= lowStockThreshold;
    const message = isLowStock
      ? `Only ${inventoryQuantity} left in stock — order soon.`
      : null;

    return {
      productId,
      variantId,
      inventoryQuantity,
      isLowStock,
      message,
    };
  }

  /**
   * Telemetry recording
   */
  async recordEvent(
    storeId: string,
    widgetId: string | null,
    eventType: "impression" | "interaction" | "dismissal"
  ): Promise<void> {
    await this.supabase.from("widget_events").insert({
      store_id: storeId,
      widget_id: widgetId,
      event_type: eventType,
    });
  }

  /**
   * Analytics overview
   */
  async getNudgeAnalytics(storeId: string): Promise<NudgeAnalytics> {
    const { count: activeCount } = await this.supabase
      .from("conversion_widgets")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("is_enabled", true);

    const { count: impressions } = await this.supabase
      .from("widget_events")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("event_type", "impression");

    const { count: interactions } = await this.supabase
      .from("widget_events")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("event_type", "interaction");

    const imp = impressions || 0;
    const inter = interactions || 0;
    const interactionRate = imp > 0 ? parseFloat(((inter / imp) * 100).toFixed(1)) : 0;

    return {
      activeWidgetsCount: activeCount || 0,
      totalImpressions: imp,
      totalInteractions: inter,
      interactionRate,
    };
  }
}
