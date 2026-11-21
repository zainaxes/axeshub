import { SupabaseClient } from "@supabase/supabase-js";

export type SegmentType = "dynamic_realtime" | "scheduled_snapshot";
export type SegmentStatus = "active" | "paused" | "draft";
export type RFMCategory =
  | "champions"
  | "loyal_customers"
  | "potential_loyalists"
  | "new_customers"
  | "at_risk"
  | "hibernating";

export type ConditionField =
  | "order_count"
  | "total_spend_cents"
  | "last_order_days_ago"
  | "avg_order_value_cents"
  | "marketing_consent"
  | "tags";

export type ConditionOperator =
  | "equals"
  | "not_equals"
  | "greater_than"
  | "greater_than_or_equal"
  | "less_than"
  | "less_than_or_equal"
  | "contains";

export interface SegmentCondition {
  field: ConditionField;
  operator: ConditionOperator;
  value: any;
}

export interface SegmentRuleTree {
  conjunction: "AND" | "OR";
  conditions: SegmentCondition[];
}

export interface CustomerEvaluationData {
  id: string;
  email?: string;
  order_count: number;
  total_spend_cents: number;
  last_order_days_ago?: number | null;
  avg_order_value_cents: number;
  marketing_consent: boolean;
  tags?: string[];
}

export interface CustomerSegment {
  id: string;
  store_id: string;
  name: string;
  description?: string | null;
  segment_type: SegmentType;
  rfm_category?: RFMCategory | null;
  rules: SegmentRuleTree;
  member_count: number;
  last_computed_at?: string | null;
  status: SegmentStatus;
  created_at: string;
  updated_at: string;
}

export interface SegmentSnapshot {
  id: string;
  store_id: string;
  segment_id: string;
  version: number;
  member_count: number;
  snapshot_data: any[];
  created_at: string;
}

export interface SegmentMembership {
  id: string;
  store_id: string;
  segment_id: string;
  customer_id: string;
  added_at: string;
  match_explanation?: { reasons: string[] };
}

export interface CohortAnalytics {
  totalSegmentsCount: number;
  totalSegmentedMembers: number;
  rfmBreakdown: Record<string, number>;
  segments: CustomerSegment[];
}

export class CohortService {
  constructor(private supabase: SupabaseClient) {}

  /**
   * RFM Pre-built templates
   */
  static getRFMTemplates(): Array<{
    name: string;
    description: string;
    rfm_category: RFMCategory;
    rules: SegmentRuleTree;
  }> {
    return [
      {
        name: "Champions",
        description: "Frequent buyers with high total spend who bought recently.",
        rfm_category: "champions",
        rules: {
          conjunction: "AND",
          conditions: [
            { field: "order_count", operator: "greater_than_or_equal", value: 3 },
            { field: "total_spend_cents", operator: "greater_than_or_equal", value: 30000 }, // $300+
            { field: "last_order_days_ago", operator: "less_than_or_equal", value: 30 },
          ],
        },
      },
      {
        name: "Loyal Customers",
        description: "Consistent customers who order frequently over time.",
        rfm_category: "loyal_customers",
        rules: {
          conjunction: "AND",
          conditions: [
            { field: "order_count", operator: "greater_than_or_equal", value: 2 },
            { field: "total_spend_cents", operator: "greater_than_or_equal", value: 15000 },
          ],
        },
      },
      {
        name: "Recent First-Time Buyers",
        description: "Customers who placed their very first order in the last 30 days.",
        rfm_category: "new_customers",
        rules: {
          conjunction: "AND",
          conditions: [
            { field: "order_count", operator: "equals", value: 1 },
            { field: "last_order_days_ago", operator: "less_than_or_equal", value: 30 },
          ],
        },
      },
      {
        name: "At-Risk / Lapsed Customers",
        description: "Previous buyers who have not purchased in over 90 days.",
        rfm_category: "at_risk",
        rules: {
          conjunction: "AND",
          conditions: [
            { field: "order_count", operator: "greater_than_or_equal", value: 1 },
            { field: "last_order_days_ago", operator: "greater_than", value: 90 },
          ],
        },
      },
      {
        name: "High AOV VIPs",
        description: "Customers whose average order value exceeds $100.",
        rfm_category: "potential_loyalists",
        rules: {
          conjunction: "AND",
          conditions: [
            { field: "avg_order_value_cents", operator: "greater_than_or_equal", value: 10000 },
          ],
        },
      },
    ];
  }

  /**
   * Pure evaluation function: tests if customer matches a rule tree and produces match explanations
   */
  static evaluateCustomer(
    customer: CustomerEvaluationData,
    ruleTree: SegmentRuleTree
  ): { matches: boolean; reasons: string[] } {
    if (!ruleTree.conditions || ruleTree.conditions.length === 0) {
      return { matches: true, reasons: ["Matches all customers (no conditions)"] };
    }

    const reasons: string[] = [];
    const conditionResults: boolean[] = [];

    for (const cond of ruleTree.conditions) {
      let passed = false;
      const actualVal = (customer as any)[cond.field];

      switch (cond.operator) {
        case "equals":
          passed = actualVal === cond.value;
          break;
        case "not_equals":
          passed = actualVal !== cond.value;
          break;
        case "greater_than":
          passed = typeof actualVal === "number" && actualVal > cond.value;
          break;
        case "greater_than_or_equal":
          passed = typeof actualVal === "number" && actualVal >= cond.value;
          break;
        case "less_than":
          passed = typeof actualVal === "number" && actualVal < cond.value;
          break;
        case "less_than_or_equal":
          passed = typeof actualVal === "number" && actualVal <= cond.value;
          break;
        case "contains":
          if (Array.isArray(actualVal)) {
            passed = actualVal.includes(cond.value);
          } else if (typeof actualVal === "string") {
            passed = actualVal.toLowerCase().includes(String(cond.value).toLowerCase());
          }
          break;
      }

      if (passed) {
        reasons.push(
          `Passed ${cond.field} ${cond.operator} ${cond.value} (actual: ${actualVal ?? "null"})`
        );
      }
      conditionResults.push(passed);
    }

    const matches =
      ruleTree.conjunction === "AND"
        ? conditionResults.every(Boolean)
        : conditionResults.some(Boolean);

    return { matches, reasons };
  }

  /**
   * List segments for a store
   */
  async getSegments(storeId: string): Promise<CustomerSegment[]> {
    const { data, error } = await this.supabase
      .from("customer_segments")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return (data || []) as CustomerSegment[];
  }

  /**
   * Get segment with memberships
   */
  async getSegment(storeId: string, segmentId: string): Promise<CustomerSegment | null> {
    const { data, error } = await this.supabase
      .from("customer_segments")
      .select("*")
      .eq("store_id", storeId)
      .eq("id", segmentId)
      .maybeSingle();

    if (error || !data) return null;
    return data as CustomerSegment;
  }

  /**
   * Create customer segment
   */
  async createSegment(
    storeId: string,
    params: {
      name: string;
      description?: string | null;
      segmentType?: SegmentType;
      rfmCategory?: RFMCategory | null;
      rules: SegmentRuleTree;
    }
  ): Promise<CustomerSegment> {
    const { data, error } = await this.supabase
      .from("customer_segments")
      .insert({
        store_id: storeId,
        name: params.name.trim(),
        description: params.description?.trim() || null,
        segment_type: params.segmentType || "dynamic_realtime",
        rfm_category: params.rfmCategory || null,
        rules: params.rules,
        member_count: 0,
        status: "active",
      })
      .select()
      .single();

    if (error) throw error;
    return data as CustomerSegment;
  }

  /**
   * Update segment rules & status
   */
  async updateSegment(
    storeId: string,
    segmentId: string,
    params: Partial<{
      name: string;
      description: string | null;
      rules: SegmentRuleTree;
      status: SegmentStatus;
    }>
  ): Promise<CustomerSegment> {
    const { data, error } = await this.supabase
      .from("customer_segments")
      .update({
        ...params,
        updated_at: new Date().toISOString(),
      })
      .eq("store_id", storeId)
      .eq("id", segmentId)
      .select()
      .single();

    if (error) throw error;
    return data as CustomerSegment;
  }

  /**
   * Recompute segment membership against customer data, create versioned snapshot, and log run
   */
  async recomputeSegmentMembers(
    storeId: string,
    segmentId: string,
    customerDataSet: CustomerEvaluationData[]
  ): Promise<{
    memberCount: number;
    matchingCustomerIds: string[];
    snapshotVersion: number;
  }> {
    const startTime = Date.now();
    const segment = await this.getSegment(storeId, segmentId);
    if (!segment) {
      throw new Error("Segment not found");
    }

    const matchingCustomers: CustomerEvaluationData[] = [];
    const explanations: Record<string, string[]> = {};

    for (const cust of customerDataSet) {
      const evalResult = CohortService.evaluateCustomer(cust, segment.rules);
      if (evalResult.matches) {
        matchingCustomers.push(cust);
        explanations[cust.id] = evalResult.reasons;
      }
    }

    // Clear previous memberships for this segment
    await this.supabase
      .from("segment_memberships")
      .delete()
      .eq("store_id", storeId)
      .eq("segment_id", segmentId);

    // Insert new memberships
    if (matchingCustomers.length > 0) {
      const membershipRows = matchingCustomers.map((c) => ({
        store_id: storeId,
        segment_id: segmentId,
        customer_id: c.id,
        match_explanation: { reasons: explanations[c.id] || [] },
      }));

      await this.supabase.from("segment_memberships").insert(membershipRows);
    }

    // Fetch latest snapshot version
    const { data: latestSnapshot } = await this.supabase
      .from("segment_snapshots")
      .select("version")
      .eq("segment_id", segmentId)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextVersion = (latestSnapshot?.version || 0) + 1;

    // Save versioned snapshot
    await this.supabase.from("segment_snapshots").insert({
      store_id: storeId,
      segment_id: segmentId,
      version: nextVersion,
      member_count: matchingCustomers.length,
      snapshot_data: matchingCustomers.map((c) => ({ id: c.id, email: c.email })),
    });

    // Update segment member count and timestamp
    await this.supabase
      .from("customer_segments")
      .update({
        member_count: matchingCustomers.length,
        last_computed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", segmentId);

    // Record computation run
    await this.supabase.from("segment_runs").insert({
      store_id: storeId,
      segment_id: segmentId,
      status: "completed",
      members_computed: matchingCustomers.length,
      duration_ms: Date.now() - startTime,
    });

    return {
      memberCount: matchingCustomers.length,
      matchingCustomerIds: matchingCustomers.map((c) => c.id),
      snapshotVersion: nextVersion,
    };
  }

  /**
   * Explain why a customer matches or does not match a segment
   */
  explainCustomerMatch(
    customer: CustomerEvaluationData,
    ruleTree: SegmentRuleTree
  ): { matches: boolean; reasons: string[] } {
    return CohortService.evaluateCustomer(customer, ruleTree);
  }

  /**
   * Get cohort analytics
   */
  async getCohortAnalytics(storeId: string): Promise<CohortAnalytics> {
    const segments = await this.getSegments(storeId);
    let totalMembers = 0;
    const rfmBreakdown: Record<string, number> = {};

    for (const seg of segments) {
      totalMembers += seg.member_count || 0;
      if (seg.rfm_category) {
        rfmBreakdown[seg.rfm_category] =
          (rfmBreakdown[seg.rfm_category] || 0) + (seg.member_count || 0);
      }
    }

    return {
      totalSegmentsCount: segments.length,
      totalSegmentedMembers: totalMembers,
      rfmBreakdown,
      segments,
    };
  }
}
