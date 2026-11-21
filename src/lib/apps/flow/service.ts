import { SupabaseClient } from "@supabase/supabase-js";

export type NodeType = "trigger" | "condition" | "delay" | "action" | "exit";
export type WorkflowStatus = "draft" | "active" | "paused" | "archived";
export type EnrollmentStatus = "active" | "completed" | "failed" | "cancelled";
export type StepRunStatus = "completed" | "failed" | "skipped";

export interface WorkflowNode {
  id?: string;
  workflow_id?: string;
  node_key: string;
  node_type: NodeType;
  config: Record<string, any>;
  position_x: number;
  position_y: number;
}

export interface WorkflowEdge {
  id?: string;
  workflow_id?: string;
  source_node_key: string;
  target_node_key: string;
  condition_branch?: "true" | "false" | null;
}

export interface Workflow {
  id: string;
  store_id: string;
  name: string;
  description?: string | null;
  trigger_event: string;
  status: WorkflowStatus;
  version: number;
  is_globally_paused: boolean;
  created_at: string;
  updated_at: string;
  nodes?: WorkflowNode[];
  edges?: WorkflowEdge[];
}

export interface WorkflowEnrollment {
  id: string;
  store_id: string;
  workflow_id: string;
  customer_id?: string | null;
  current_node_key: string;
  context_data: Record<string, any>;
  status: EnrollmentStatus;
  enrolled_at: string;
  completed_at?: string | null;
  error_message?: string | null;
  idempotency_key: string;
}

export interface WorkflowStepRun {
  id: string;
  store_id: string;
  enrollment_id: string;
  workflow_id: string;
  node_key: string;
  node_type: string;
  status: StepRunStatus;
  output_data: Record<string, any>;
  error_message?: string | null;
  started_at: string;
  finished_at: string;
}

export interface FlowAnalytics {
  activeWorkflowsCount: number;
  totalEnrollmentsCount: number;
  completedEnrollmentsCount: number;
  failedEnrollmentsCount: number;
  recentStepRuns: WorkflowStepRun[];
}

export class FlowService {
  constructor(private supabase: SupabaseClient) {}

  /**
   * List workflows for store
   */
  async getWorkflows(storeId: string): Promise<Workflow[]> {
    const { data, error } = await this.supabase
      .from("workflows")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return (data || []) as Workflow[];
  }

  /**
   * Get workflow with nodes and edges
   */
  async getWorkflowWithGraph(storeId: string, workflowId: string): Promise<Workflow | null> {
    const { data: wf, error: wfErr } = await this.supabase
      .from("workflows")
      .select("*")
      .eq("store_id", storeId)
      .eq("id", workflowId)
      .maybeSingle();

    if (wfErr || !wf) return null;

    const [nodesRes, edgesRes] = await Promise.all([
      this.supabase.from("workflow_nodes").select("*").eq("workflow_id", workflowId),
      this.supabase.from("workflow_edges").select("*").eq("workflow_id", workflowId),
    ]);

    return {
      ...(wf as Workflow),
      nodes: (nodesRes.data || []) as WorkflowNode[],
      edges: (edgesRes.data || []) as WorkflowEdge[],
    };
  }

  /**
   * Create workflow
   */
  async createWorkflow(
    storeId: string,
    params: {
      name: string;
      description?: string | null;
      triggerEvent: string;
      nodes?: WorkflowNode[];
      edges?: WorkflowEdge[];
    }
  ): Promise<Workflow> {
    const { data: wf, error } = await this.supabase
      .from("workflows")
      .insert({
        store_id: storeId,
        name: params.name.trim(),
        description: params.description?.trim() || null,
        trigger_event: params.triggerEvent,
        status: "active",
        version: 1,
        is_globally_paused: false,
      })
      .select()
      .single();

    if (error) throw error;

    const workflowId = wf.id;

    // Insert default nodes if provided, or basic trigger -> exit
    const nodesToInsert = params.nodes && params.nodes.length > 0 ? params.nodes : [
      {
        node_key: "trigger_start",
        node_type: "trigger" as const,
        config: { event: params.triggerEvent },
        position_x: 100,
        position_y: 100,
      },
      {
        node_key: "exit_end",
        node_type: "exit" as const,
        config: {},
        position_x: 100,
        position_y: 300,
      },
    ];

    const edgesToInsert = params.edges && params.edges.length > 0 ? params.edges : [
      {
        source_node_key: "trigger_start",
        target_node_key: "exit_end",
        condition_branch: null,
      },
    ];

    await this.supabase.from("workflow_nodes").insert(
      nodesToInsert.map((n) => ({ ...n, store_id: storeId, workflow_id: workflowId }))
    );

    await this.supabase.from("workflow_edges").insert(
      edgesToInsert.map((e) => ({ ...e, store_id: storeId, workflow_id: workflowId }))
    );

    return (await this.getWorkflowWithGraph(storeId, workflowId))!;
  }

  /**
   * Update workflow status or global pause
   */
  async updateWorkflow(
    storeId: string,
    workflowId: string,
    params: Partial<{
      name: string;
      description: string | null;
      status: WorkflowStatus;
      is_globally_paused: boolean;
    }>
  ): Promise<Workflow> {
    const { data, error } = await this.supabase
      .from("workflows")
      .update({
        ...params,
        updated_at: new Date().toISOString(),
      })
      .eq("store_id", storeId)
      .eq("id", workflowId)
      .select()
      .single();

    if (error) throw error;
    return (await this.getWorkflowWithGraph(storeId, workflowId))!;
  }

  /**
   * Pre-built Workflow Templates
   */
  static getTemplates(): Array<{
    name: string;
    description: string;
    triggerEvent: string;
    nodes: WorkflowNode[];
    edges: WorkflowEdge[];
  }> {
    return [
      {
        name: "VIP Post-Purchase Rewards",
        description: "When an order is paid, check if value exceeds $100. If yes, add VIP tag and issue a 15% discount coupon.",
        triggerEvent: "order.paid",
        nodes: [
          {
            node_key: "trigger_order_paid",
            node_type: "trigger",
            config: { event: "order.paid" },
            position_x: 100,
            position_y: 100,
          },
          {
            node_key: "check_high_value",
            node_type: "condition",
            config: { field: "order_total_cents", operator: "greater_than_or_equal", value: 10000 },
            position_x: 100,
            position_y: 200,
          },
          {
            node_key: "tag_customer_vip",
            node_type: "action",
            config: { action_type: "add_customer_tag", tag: "VIP_SPENDER" },
            position_x: 250,
            position_y: 320,
          },
          {
            node_key: "issue_reward_coupon",
            node_type: "action",
            config: { action_type: "issue_discount_code", discount_code: "VIP-REWARD-15" },
            position_x: 250,
            position_y: 440,
          },
          {
            node_key: "exit_flow",
            node_type: "exit",
            config: {},
            position_x: 100,
            position_y: 560,
          },
        ],
        edges: [
          { source_node_key: "trigger_order_paid", target_node_key: "check_high_value" },
          { source_node_key: "check_high_value", target_node_key: "tag_customer_vip", condition_branch: "true" },
          { source_node_key: "check_high_value", target_node_key: "exit_flow", condition_branch: "false" },
          { source_node_key: "tag_customer_vip", target_node_key: "issue_reward_coupon" },
          { source_node_key: "issue_reward_coupon", target_node_key: "exit_flow" },
        ],
      },
      {
        name: "Welcome Onboarding Sequence",
        description: "When a customer account is created, issue a welcome coupon and dispatch webhook.",
        triggerEvent: "customer.created",
        nodes: [
          {
            node_key: "trigger_customer_created",
            node_type: "trigger",
            config: { event: "customer.created" },
            position_x: 100,
            position_y: 100,
          },
          {
            node_key: "action_welcome_coupon",
            node_type: "action",
            config: { action_type: "issue_discount_code", discount_code: "WELCOME10" },
            position_x: 100,
            position_y: 200,
          },
          {
            node_key: "exit_welcome",
            node_type: "exit",
            config: {},
            position_x: 100,
            position_y: 350,
          },
        ],
        edges: [
          { source_node_key: "trigger_customer_created", target_node_key: "action_welcome_coupon" },
          { source_node_key: "action_welcome_coupon", target_node_key: "exit_welcome" },
        ],
      },
    ];
  }

  /**
   * Enroll a customer and execute workflow graph synchronously/durably
   */
  async enrollAndExecute(
    storeId: string,
    params: {
      workflowId: string;
      customerId?: string | null;
      contextData: Record<string, any>;
      idempotencyKey: string;
    }
  ): Promise<{
    enrollment: WorkflowEnrollment;
    executedStepsCount: number;
    actionsDispatched: Record<string, any>[];
  }> {
    // 1. Fetch workflow graph
    const workflow = await this.getWorkflowWithGraph(storeId, params.workflowId);
    if (!workflow) {
      throw new Error("Workflow not found");
    }

    if (workflow.status !== "active" || workflow.is_globally_paused) {
      throw new Error("Workflow is not active or is paused");
    }

    // 2. Idempotency Check: if already enrolled with this key, return existing
    const { data: existingEnrollment } = await this.supabase
      .from("workflow_enrollments")
      .select("*")
      .eq("store_id", storeId)
      .eq("workflow_id", params.workflowId)
      .eq("idempotency_key", params.idempotencyKey)
      .maybeSingle();

    if (existingEnrollment) {
      return {
        enrollment: existingEnrollment as WorkflowEnrollment,
        executedStepsCount: 0,
        actionsDispatched: [],
      };
    }

    // 3. Locate trigger node
    const nodes = workflow.nodes || [];
    const edges = workflow.edges || [];
    const triggerNode = nodes.find((n) => n.node_type === "trigger") || nodes[0];
    if (!triggerNode) {
      throw new Error("Workflow has no starting node");
    }

    // 4. Create enrollment record
    const { data: enrollment, error: enrollErr } = await this.supabase
      .from("workflow_enrollments")
      .insert({
        store_id: storeId,
        workflow_id: params.workflowId,
        customer_id: params.customerId || null,
        current_node_key: triggerNode.node_key,
        context_data: params.contextData,
        status: "active",
        idempotency_key: params.idempotencyKey,
      })
      .select()
      .single();

    if (enrollErr) throw enrollErr;

    // 5. Traverse and execute graph with infinite loop detection guard (max 50 steps)
    let currentNode: WorkflowNode | undefined = triggerNode;
    let stepsCount = 0;
    const actionsDispatched: Record<string, any>[] = [];
    const MAX_STEPS = 50;

    while (currentNode && stepsCount < MAX_STEPS) {
      stepsCount++;
      const stepStartTime = new Date().toISOString();
      let stepStatus: StepRunStatus = "completed";
      let outputData: Record<string, any> = {};
      let nextBranch: "true" | "false" | null = null;

      try {
        switch (currentNode.node_type) {
          case "trigger":
            outputData = { event: workflow.trigger_event };
            break;

          case "condition": {
            const condConfig = currentNode.config || {};
            const condField: string = condConfig.field;
            const condOperator: string = condConfig.operator;
            const condValue: any = condConfig.value;
            const actualVal: any = params.contextData[condField];
            let passed = false;

            if (condOperator === "greater_than_or_equal") passed = actualVal >= condValue;
            else if (condOperator === "equals") passed = actualVal === condValue;
            else if (condOperator === "less_than") passed = actualVal < condValue;
            else if (condOperator === "greater_than") passed = actualVal > condValue;
            else passed = Boolean(actualVal);

            nextBranch = passed ? "true" : "false";
            outputData = { evaluated: passed, field: condField, actualVal, expected: condValue };
            break;
          }

          case "action": {
            outputData = { action: currentNode.config.action_type, details: currentNode.config };
            actionsDispatched.push(outputData);
            break;
          }

          case "delay": {
            outputData = { delayedMinutes: currentNode.config.minutes || 0 };
            break;
          }

          case "exit": {
            outputData = { exited: true };
            break;
          }
        }
      } catch (err: any) {
        stepStatus = "failed";
        outputData = { error: err.message };
      }

      // Record step run
      await this.supabase.from("workflow_step_runs").insert({
        store_id: storeId,
        enrollment_id: enrollment.id,
        workflow_id: workflow.id,
        node_key: currentNode.node_key,
        node_type: currentNode.node_type,
        status: stepStatus,
        output_data: outputData,
        started_at: stepStartTime,
        finished_at: new Date().toISOString(),
      });

      if (currentNode.node_type === "exit" || stepStatus === "failed") {
        break;
      }

      // Find next node via edges
      const outgoingEdges = edges.filter((e: WorkflowEdge) => e.source_node_key === currentNode!.node_key);
      let targetEdge: WorkflowEdge | undefined;

      if (currentNode.node_type === "condition") {
        targetEdge = outgoingEdges.find((e: WorkflowEdge) => e.condition_branch === nextBranch);
      } else {
        targetEdge = outgoingEdges[0];
      }

      if (targetEdge) {
        currentNode = nodes.find((n: WorkflowNode) => n.node_key === targetEdge!.target_node_key);
      } else {
        currentNode = undefined;
      }
    }

    // 6. Finalize enrollment state
    const finalStatus: EnrollmentStatus = stepsCount >= MAX_STEPS ? "failed" : "completed";
    const { data: updatedEnrollment } = await this.supabase
      .from("workflow_enrollments")
      .update({
        status: finalStatus,
        completed_at: new Date().toISOString(),
        error_message: stepsCount >= MAX_STEPS ? "Workflow exceeded maximum step limit (loop detected)" : null,
      })
      .eq("id", enrollment.id)
      .select()
      .single();

    return {
      enrollment: (updatedEnrollment || enrollment) as WorkflowEnrollment,
      executedStepsCount: stepsCount,
      actionsDispatched,
    };
  }

  /**
   * Analytics and run logs
   */
  async getFlowAnalytics(storeId: string): Promise<FlowAnalytics> {
    const { data: wfs } = await this.supabase
      .from("workflows")
      .select("id, status")
      .eq("store_id", storeId);

    const activeWfs = (wfs || []).filter((w) => w.status === "active").length;

    const { data: enrollments } = await this.supabase
      .from("workflow_enrollments")
      .select("status")
      .eq("store_id", storeId);

    let completed = 0;
    let failed = 0;
    for (const e of enrollments || []) {
      if (e.status === "completed") completed++;
      if (e.status === "failed") failed++;
    }

    const { data: recentRuns } = await this.supabase
      .from("workflow_step_runs")
      .select("*")
      .eq("store_id", storeId)
      .order("started_at", { ascending: false })
      .limit(10);

    return {
      activeWorkflowsCount: activeWfs,
      totalEnrollmentsCount: enrollments?.length || 0,
      completedEnrollmentsCount: completed,
      failedEnrollmentsCount: failed,
      recentStepRuns: (recentRuns || []) as WorkflowStepRun[],
    };
  }
}
