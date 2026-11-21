import { SupabaseClient } from "@supabase/supabase-js";
import crypto from "crypto";

export type ReturnStatus =
  | "requested"
  | "approved"
  | "received"
  | "inspected"
  | "resolved"
  | "rejected";

export type ResolutionType = "refund_to_original" | "store_credit" | "exchange";
export type RestockDisposition = "restock" | "damaged" | "discard";
export type ReturnReasonCode =
  | "damaged"
  | "wrong_item"
  | "wrong_size"
  | "not_as_described"
  | "changed_mind";
export type ItemCondition = "unopened" | "opened" | "defective";

export interface ReturnPolicy {
  id: string;
  store_id: string;
  window_days: number;
  allow_refund_original: boolean;
  allow_store_credit: boolean;
  allow_exchange: boolean;
  restocking_fee_cents: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ReturnLine {
  id?: string;
  case_id?: string;
  order_item_id?: string | null;
  product_id?: string | null;
  title: string;
  quantity: number;
  reason_code: ReturnReasonCode;
  item_condition: ItemCondition;
  unit_price_cents: number;
}

export interface ReturnEvent {
  id: string;
  case_id: string;
  from_status?: string | null;
  to_status: ReturnStatus;
  actor_id?: string | null;
  note?: string | null;
  created_at: string;
}

export interface ReturnCase {
  id: string;
  store_id: string;
  order_id?: string | null;
  customer_id?: string | null;
  rma_number: string;
  status: ReturnStatus;
  resolution_type: ResolutionType;
  refund_amount_cents: number;
  currency: string;
  customer_note?: string | null;
  merchant_note?: string | null;
  restock_disposition?: RestockDisposition | null;
  created_at: string;
  updated_at: string;
  lines?: ReturnLine[];
  events?: ReturnEvent[];
}

export interface ReturnAnalytics {
  totalCasesCount: number;
  pendingReviewCount: number;
  approvedCount: number;
  resolvedCount: number;
  totalRefundedCents: number;
  reasonsBreakdown: Record<string, number>;
  recentCases: ReturnCase[];
}

export class ReturnService {
  constructor(private supabase: SupabaseClient) {}

  /**
   * Helper to generate unique human-readable RMA number
   */
  static generateRMANumber(prefix = "RMA"): string {
    const part1 = crypto.randomBytes(2).toString("hex").toUpperCase();
    const part2 = crypto.randomBytes(2).toString("hex").toUpperCase();
    return `${prefix}-${part1}-${part2}`;
  }

  /**
   * Fetch or initialize store return policy
   */
  async getOrCreatePolicy(storeId: string): Promise<ReturnPolicy> {
    const { data: existing } = await this.supabase
      .from("return_policies")
      .select("*")
      .eq("store_id", storeId)
      .maybeSingle();

    if (existing) {
      return existing as ReturnPolicy;
    }

    const { data: created, error } = await this.supabase
      .from("return_policies")
      .insert({
        store_id: storeId,
        window_days: 30,
        allow_refund_original: true,
        allow_store_credit: true,
        allow_exchange: true,
        restocking_fee_cents: 0,
      })
      .select()
      .single();

    if (error) throw error;
    return created as ReturnPolicy;
  }

  /**
   * Create return request (RMA) with server-side eligibility checks
   */
  async createReturnCase(
    storeId: string,
    params: {
      orderId?: string | null;
      customerId?: string | null;
      orderCreatedAt?: string;
      resolutionType: ResolutionType;
      currency?: string;
      customerNote?: string | null;
      lines: Array<{
        orderItemId?: string | null;
        productId?: string | null;
        title: string;
        quantity: number;
        reasonCode: ReturnReasonCode;
        itemCondition: ItemCondition;
        unitPriceCents: number;
        purchasedQuantity?: number;
      }>;
    }
  ): Promise<ReturnCase> {
    if (!params.lines || params.lines.length === 0) {
      throw new Error("Return request must contain at least one item line");
    }

    const policy = await this.getOrCreatePolicy(storeId);

    // 1. Check order age against return policy window
    if (params.orderCreatedAt) {
      const orderDate = new Date(params.orderCreatedAt);
      const daysSinceOrder = Math.floor(
        (Date.now() - orderDate.getTime()) / (1000 * 60 * 60 * 24)
      );
      if (daysSinceOrder > policy.window_days) {
        throw new Error(
          `Order is outside the ${policy.window_days}-day return eligibility window (${daysSinceOrder} days elapsed)`
        );
      }
    }

    // 2. Validate line quantities against purchased quantity
    let totalValueCents = 0;
    for (const line of params.lines) {
      if (line.quantity <= 0) {
        throw new Error("Return line quantity must be greater than zero");
      }
      if (line.purchasedQuantity && line.quantity > line.purchasedQuantity) {
        throw new Error(
          `Cannot return ${line.quantity} units of "${line.title}". Only ${line.purchasedQuantity} were purchased.`
        );
      }
      totalValueCents += line.quantity * line.unitPriceCents;
    }

    // Calculate refund amount after deducting any restocking fee
    const refundAmountCents = Math.max(0, totalValueCents - policy.restocking_fee_cents);
    const rmaNumber = ReturnService.generateRMANumber();

    // 3. Insert return case
    const { data: returnCase, error: caseErr } = await this.supabase
      .from("return_cases")
      .insert({
        store_id: storeId,
        order_id: params.orderId || null,
        customer_id: params.customerId || null,
        rma_number: rmaNumber,
        status: "requested",
        resolution_type: params.resolutionType,
        refund_amount_cents: refundAmountCents,
        currency: (params.currency || "USD").toUpperCase(),
        customer_note: params.customerNote?.trim() || null,
      })
      .select()
      .single();

    if (caseErr) throw caseErr;

    // 4. Insert lines
    const lineInserts = params.lines.map((l) => ({
      store_id: storeId,
      case_id: returnCase.id,
      order_item_id: l.orderItemId || null,
      product_id: l.productId || null,
      title: l.title,
      quantity: l.quantity,
      reason_code: l.reasonCode,
      item_condition: l.itemCondition,
      unit_price_cents: l.unitPriceCents,
    }));

    await this.supabase.from("return_lines").insert(lineInserts);

    // 5. Initial audit event
    await this.supabase.from("return_events").insert({
      store_id: storeId,
      case_id: returnCase.id,
      from_status: null,
      to_status: "requested",
      note: `Return case requested by customer. RMA ${rmaNumber} generated.`,
    });

    return (await this.getCaseWithDetails(storeId, returnCase.id))!;
  }

  /**
   * Transition case status across lifecycle
   */
  async transitionCaseStatus(
    storeId: string,
    caseId: string,
    params: {
      nextStatus: ReturnStatus;
      resolutionType?: ResolutionType;
      restockDisposition?: RestockDisposition;
      merchantNote?: string | null;
      actorId?: string | null;
    }
  ): Promise<ReturnCase> {
    const current = await this.getCaseWithDetails(storeId, caseId);
    if (!current) {
      throw new Error("Return case not found");
    }

    const updatePayload: Record<string, any> = {
      status: params.nextStatus,
      updated_at: new Date().toISOString(),
    };

    if (params.resolutionType) updatePayload.resolution_type = params.resolutionType;
    if (params.restockDisposition) updatePayload.restock_disposition = params.restockDisposition;
    if (params.merchantNote !== undefined) updatePayload.merchant_note = params.merchantNote;

    const { error: updateErr } = await this.supabase
      .from("return_cases")
      .update(updatePayload)
      .eq("store_id", storeId)
      .eq("id", caseId);

    if (updateErr) throw updateErr;

    // Append to audit event log
    await this.supabase.from("return_events").insert({
      store_id: storeId,
      case_id: caseId,
      from_status: current.status,
      to_status: params.nextStatus,
      actor_id: params.actorId || null,
      note: params.merchantNote || `Status updated from ${current.status} to ${params.nextStatus}`,
    });

    return (await this.getCaseWithDetails(storeId, caseId))!;
  }

  /**
   * Get return case with lines and timeline events
   */
  async getCaseWithDetails(storeId: string, caseId: string): Promise<ReturnCase | null> {
    const { data: returnCase, error } = await this.supabase
      .from("return_cases")
      .select("*")
      .eq("store_id", storeId)
      .eq("id", caseId)
      .maybeSingle();

    if (error || !returnCase) return null;

    const [linesRes, eventsRes] = await Promise.all([
      this.supabase.from("return_lines").select("*").eq("case_id", caseId),
      this.supabase
        .from("return_events")
        .select("*")
        .eq("case_id", caseId)
        .order("created_at", { ascending: false }),
    ]);

    return {
      ...(returnCase as ReturnCase),
      lines: (linesRes.data || []) as ReturnLine[],
      events: (eventsRes.data || []) as ReturnEvent[],
    };
  }

  /**
   * Lookup RMA by code for customer portal
   */
  async lookupRMA(storeId: string, rmaNumber: string): Promise<ReturnCase | null> {
    const { data: returnCase, error } = await this.supabase
      .from("return_cases")
      .select("id, rma_number, status, resolution_type, refund_amount_cents, currency, created_at, updated_at")
      .eq("store_id", storeId)
      .eq("rma_number", rmaNumber.trim().toUpperCase())
      .maybeSingle();

    if (error || !returnCase) return null;

    const { data: events } = await this.supabase
      .from("return_events")
      .select("to_status, note, created_at")
      .eq("case_id", returnCase.id)
      .order("created_at", { ascending: false });

    return {
      ...(returnCase as ReturnCase),
      events: (events || []) as ReturnEvent[],
    };
  }

  /**
   * List return cases
   */
  async getReturnCases(
    storeId: string,
    options?: { status?: ReturnStatus; limit?: number }
  ): Promise<ReturnCase[]> {
    let query = this.supabase
      .from("return_cases")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });

    if (options?.status) {
      query = query.eq("status", options.status);
    }
    if (options?.limit) {
      query = query.limit(options.limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as ReturnCase[];
  }

  /**
   * Analytics
   */
  async getReturnAnalytics(storeId: string): Promise<ReturnAnalytics> {
    const cases = await this.getReturnCases(storeId, { limit: 100 });

    let pending = 0;
    let approved = 0;
    let resolved = 0;
    let totalRefunded = 0;
    const reasonsBreakdown: Record<string, number> = {};

    for (const c of cases) {
      if (c.status === "requested") pending++;
      else if (c.status === "approved" || c.status === "received" || c.status === "inspected") approved++;
      else if (c.status === "resolved") {
        resolved++;
        totalRefunded += c.refund_amount_cents || 0;
      }
    }

    const { data: allLines } = await this.supabase
      .from("return_lines")
      .select("reason_code")
      .eq("store_id", storeId);

    for (const l of allLines || []) {
      reasonsBreakdown[l.reason_code] = (reasonsBreakdown[l.reason_code] || 0) + 1;
    }

    return {
      totalCasesCount: cases.length,
      pendingReviewCount: pending,
      approvedCount: approved,
      resolvedCount: resolved,
      totalRefundedCents: totalRefunded,
      reasonsBreakdown,
      recentCases: cases.slice(0, 10),
    };
  }
}
