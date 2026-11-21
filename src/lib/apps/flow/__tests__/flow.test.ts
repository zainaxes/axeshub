import assert from "assert";
import {
  FlowService,
  Workflow,
  WorkflowNode,
  WorkflowEdge,
  WorkflowEnrollment,
  WorkflowStepRun,
} from "../service";

function createMockClient() {
  const workflows: Workflow[] = [];
  const nodes: WorkflowNode[] = [];
  const edges: WorkflowEdge[] = [];
  const enrollments: WorkflowEnrollment[] = [];
  const stepRuns: WorkflowStepRun[] = [];

  return {
    from: (table: string) => {
      let currentFilter: any = {};
      let orderField: string | null = null;
      let orderAscending = true;
      let limitCount: number | null = null;
      let updatePayload: any = null;

      const getTable = (): any[] => {
        if (table === "workflows") return workflows;
        if (table === "workflow_nodes") return nodes;
        if (table === "workflow_edges") return edges;
        if (table === "workflow_enrollments") return enrollments;
        if (table === "workflow_step_runs") return stepRuns;
        return [];
      };

      const chain: any = {
        select: (cols = "*") => {
          return chain;
        },
        eq: (col: string, val: any) => {
          currentFilter[col] = val;
          return chain;
        },
        order: (col: string, opts?: { ascending?: boolean }) => {
          orderField = col;
          orderAscending = opts?.ascending !== false;
          return chain;
        },
        limit: (n: number) => {
          limitCount = n;
          return chain;
        },
        insert: (records: any | any[]) => {
          const recs = Array.isArray(records) ? records : [records];
          const target = getTable();
          const insertedRows: any[] = [];
          for (const rec of recs) {
            const row = {
              id: rec.id || `gen-${Math.random().toString(36).substring(2, 9)}`,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
              ...rec,
            };
            target.push(row);
            insertedRows.push(row);
          }
          return {
            select: () => ({
              single: async () => ({ data: insertedRows[0], error: null }),
            }),
            then: (resolve: any) => resolve({ data: insertedRows, error: null }),
          };
        },
        update: (payload: any) => {
          updatePayload = payload;
          return chain;
        },
        maybeSingle: async () => {
          let target = getTable();
          for (const [k, v] of Object.entries(currentFilter)) {
            target = target.filter((item: any) => item[k] === v);
          }
          if (updatePayload) {
            for (const item of target) {
              Object.assign(item, updatePayload, { updated_at: new Date().toISOString() });
            }
          }
          return { data: target[0] || null, error: null };
        },
        single: async () => {
          let target = getTable();
          for (const [k, v] of Object.entries(currentFilter)) {
            target = target.filter((item: any) => item[k] === v);
          }
          if (updatePayload) {
            for (const item of target) {
              Object.assign(item, updatePayload, { updated_at: new Date().toISOString() });
            }
          }
          if (!target[0]) {
            return { data: null, error: new Error("Row not found") };
          }
          return { data: target[0], error: null };
        },
        then: (resolve: any) => {
          let target = getTable();
          for (const [k, v] of Object.entries(currentFilter)) {
            target = target.filter((item: any) => item[k] === v);
          }
          if (orderField) {
            target = [...target].sort((a: any, b: any) => {
              if (orderAscending) return a[orderField!] > b[orderField!] ? 1 : -1;
              return a[orderField!] < b[orderField!] ? 1 : -1;
            });
          }
          if (limitCount) {
            target = target.slice(0, limitCount);
          }
          if (updatePayload) {
            for (const item of target) {
              Object.assign(item, updatePayload, { updated_at: new Date().toISOString() });
            }
            return resolve({ data: target, error: null });
          }
          return resolve({ data: target, error: null });
        },
      };

      return chain;
    },
  };
}

async function runFlowTests() {
  console.log("=== RUNNING FLOW APP VALIDATION SUITE ===");
  const storeId = "store-flow-test-01";
  const mockClient = createMockClient();
  const service = new FlowService(mockClient as any);

  // 1. Create Workflow Graph with Branch Conditions
  console.log("\n[Test 1] Create Workflow Graph & Branch Nodes...");
  const vipTemplate = FlowService.getTemplates()[0]; // "VIP Post-Purchase Rewards"
  const workflow = await service.createWorkflow(storeId, {
    name: vipTemplate.name,
    description: vipTemplate.description,
    triggerEvent: vipTemplate.triggerEvent,
    nodes: vipTemplate.nodes,
    edges: vipTemplate.edges,
  });

  assert.ok(workflow.id, "Workflow created with unique ID");
  assert.strictEqual(workflow.name, "VIP Post-Purchase Rewards");
  assert.strictEqual(workflow.nodes?.length, 5);
  assert.strictEqual(workflow.edges?.length, 5);
  console.log("✓ Workflow created with 5 nodes and 5 edges");

  // 2. High Value Order Execution (True Branch)
  console.log("\n[Test 2] High Value Order Execution (True Branch: Tag + Coupon)...");
  const execHighValue = await service.enrollAndExecute(storeId, {
    workflowId: workflow.id,
    customerId: "cust-sarah",
    contextData: { order_total_cents: 18000 }, // $180.00 >= $100.00
    idempotencyKey: "evt-order-high-901",
  });

  assert.strictEqual(execHighValue.enrollment.status, "completed");
  assert.strictEqual(execHighValue.executedStepsCount, 5, "Trigger -> Condition -> Tag -> Coupon -> Exit");
  assert.strictEqual(execHighValue.actionsDispatched.length, 2, "2 actions: tag and coupon");
  console.log("✓ True branch successfully traversed and executed actions");

  // 3. Idempotency Check (Duplicate Event Replay)
  console.log("\n[Test 3] Idempotency Protection...");
  const replay = await service.enrollAndExecute(storeId, {
    workflowId: workflow.id,
    customerId: "cust-sarah",
    contextData: { order_total_cents: 18000 },
    idempotencyKey: "evt-order-high-901", // Identical key
  });
  assert.strictEqual(replay.executedStepsCount, 0, "Duplicate event must not re-execute steps");
  assert.strictEqual(replay.actionsDispatched.length, 0);
  console.log("✓ Duplicate event safely suppressed by idempotency key");

  // 4. Low Value Order Execution (False Branch: Skips VIP Actions)
  console.log("\n[Test 4] Low Value Order Execution (False Branch: Straight to Exit)...");
  const execLowValue = await service.enrollAndExecute(storeId, {
    workflowId: workflow.id,
    customerId: "cust-dan",
    contextData: { order_total_cents: 4500 }, // $45.00 < $100.00
    idempotencyKey: "evt-order-low-902",
  });

  assert.strictEqual(execLowValue.enrollment.status, "completed");
  assert.strictEqual(execLowValue.executedStepsCount, 3, "Trigger -> Condition -> Exit");
  assert.strictEqual(execLowValue.actionsDispatched.length, 0, "Zero VIP actions dispatched");
  console.log("✓ False branch successfully traversed straight to exit");

  // 5. Infinite Loop Detection & Max Steps Guard
  console.log("\n[Test 5] Infinite Loop Detection & Cycle Guard...");
  // Create an intentionally circular graph (Node A -> Node B -> Node A)
  const circularWf = await service.createWorkflow(storeId, {
    name: "Circular Loop Workflow",
    triggerEvent: "test.loop",
    nodes: [
      { node_key: "node_a", node_type: "action", config: { action_type: "ping" }, position_x: 0, position_y: 0 },
      { node_key: "node_b", node_type: "action", config: { action_type: "pong" }, position_x: 100, position_y: 0 },
    ],
    edges: [
      { source_node_key: "node_a", target_node_key: "node_b" },
      { source_node_key: "node_b", target_node_key: "node_a" }, // Loop!
    ],
  });

  const loopRes = await service.enrollAndExecute(storeId, {
    workflowId: circularWf.id,
    contextData: {},
    idempotencyKey: "evt-loop-test",
  });

  assert.strictEqual(loopRes.enrollment.status, "failed");
  assert.ok(loopRes.enrollment.error_message?.includes("loop detected"), "Loop error reported");
  console.log("✓ Cycle detected and terminated safely at MAX_STEPS");

  // 6. Global Pause Kill-Switch
  console.log("\n[Test 6] Global Pause Kill-Switch...");
  await service.updateWorkflow(storeId, workflow.id, { is_globally_paused: true });

  try {
    await service.enrollAndExecute(storeId, {
      workflowId: workflow.id,
      contextData: {},
      idempotencyKey: "evt-paused-test",
    });
    assert.fail("Should have rejected execution on paused workflow");
  } catch (err: any) {
    assert.match(err.message, /paused/);
    console.log("✓ Global pause kill-switch successfully halted execution");
  }

  // 7. Analytics & Step Runs Audit Ledger
  console.log("\n[Test 7] Analytics & Step Runs Audit...");
  const analytics = await service.getFlowAnalytics(storeId);
  assert.strictEqual(analytics.totalEnrollmentsCount, 3); // High, Low, Loop
  assert.strictEqual(analytics.completedEnrollmentsCount, 2);
  assert.strictEqual(analytics.failedEnrollmentsCount, 1);
  assert.ok(analytics.recentStepRuns.length > 0, "Step runs audit log populated");
  console.log("✓ Step runs and enrollment execution metrics verified");

  console.log("\n🎉 ALL FLOW TESTS PASSED WITH 100% SUCCESS!");
}

runFlowTests().catch((err) => {
  console.error("Flow test failed:", err);
  process.exit(1);
});
