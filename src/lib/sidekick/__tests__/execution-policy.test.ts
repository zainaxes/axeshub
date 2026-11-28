import test from "node:test";
import assert from "node:assert/strict";
import {
  classifyToolRisk,
  evaluateExecutionPolicy,
  normalizeExecutionMode,
} from "../execution-policy";
import { resolveThinkingEffortForModel } from "../models";

test("Default mode requires approval for read, safe_write, and critical_write", () => {
  for (const toolName of ["searchProducts", "updateProduct", "deleteProduct"]) {
    const decision = evaluateExecutionPolicy({
      mode: "default",
      storeId: "store-1",
      userId: "user-1",
      toolName,
      riskLevel: classifyToolRisk(toolName),
      resourceSummary: toolName,
    });
    assert.equal(decision.permitted, false);
    assert.equal(decision.requiresApproval, true);
  }

  const approved = evaluateExecutionPolicy({
    mode: "default",
    storeId: "store-1",
    userId: "user-1",
    toolName: "searchProducts",
    riskLevel: classifyToolRisk("searchProducts"),
    resourceSummary: "searchProducts",
    approvedTools: new Set(["searchProducts"]),
  });
  assert.equal(approved.permitted, true);
  assert.equal(approved.requiresApproval, false);
});

test("Auto mode permits read and safe_write, pauses on critical_write, blocks missing scope", () => {
  const readDecision = evaluateExecutionPolicy({
    mode: "auto",
    storeId: "store-1",
    userId: "user-1",
    toolName: "searchOrders",
    riskLevel: classifyToolRisk("searchOrders"),
    resourceSummary: "searchOrders",
  });
  assert.equal(readDecision.permitted, true);

  const safeWriteDecision = evaluateExecutionPolicy({
    mode: "auto",
    storeId: "store-1",
    userId: "user-1",
    toolName: "updateProduct",
    riskLevel: classifyToolRisk("updateProduct"),
    resourceSummary: "updateProduct",
  });
  assert.equal(safeWriteDecision.permitted, true);

  const criticalDecision = evaluateExecutionPolicy({
    mode: "auto",
    storeId: "store-1",
    userId: "user-1",
    toolName: "cancelAndRefundOrder",
    riskLevel: classifyToolRisk("cancelAndRefundOrder"),
    resourceSummary: "cancelAndRefundOrder",
  });
  assert.equal(criticalDecision.permitted, false);
  assert.equal(criticalDecision.requiresApproval, true);

  const scopeViolation = evaluateExecutionPolicy({
    mode: "auto",
    storeId: "",
    userId: "user-1",
    toolName: "searchProducts",
    riskLevel: "read",
    resourceSummary: "searchProducts",
  });
  assert.equal(scopeViolation.permitted, false);
  assert.equal(scopeViolation.requiresApproval, false);
});

test("Turbo mode runs authorized workflows end-to-end while enforcing boundaries", () => {
  const multiStepRead = evaluateExecutionPolicy({
    mode: "turbo",
    storeId: "store-1",
    userId: "user-1",
    toolName: "getStoreAnalytics",
    riskLevel: classifyToolRisk("getStoreAnalytics"),
    resourceSummary: "getStoreAnalytics",
  });
  assert.equal(multiStepRead.permitted, true);

  const multiStepWrite = evaluateExecutionPolicy({
    mode: "turbo",
    storeId: "store-1",
    userId: "user-1",
    toolName: "adjustInventoryStock",
    riskLevel: classifyToolRisk("adjustInventoryStock"),
    resourceSummary: "adjustInventoryStock",
  });
  assert.equal(multiStepWrite.permitted, true);

  const standingCritical = evaluateExecutionPolicy({
    mode: "turbo",
    storeId: "store-1",
    userId: "user-1",
    toolName: "deleteProduct",
    riskLevel: classifyToolRisk("deleteProduct"),
    resourceSummary: "deleteProduct",
    standingCriticalApproved: true,
  });
  assert.equal(standingCritical.permitted, true);

  const blockedWithoutStore = evaluateExecutionPolicy({
    mode: "turbo",
    storeId: "",
    userId: "user-1",
    toolName: "deleteProduct",
    riskLevel: "critical_write",
    resourceSummary: "deleteProduct",
    standingCriticalApproved: true,
  });
  assert.equal(blockedWithoutStore.permitted, false);
});

test("Thinking effort resolves per model capabilities and normalizes invalid modes", () => {
  assert.equal(normalizeExecutionMode("TURBO"), "turbo");
  assert.equal(normalizeExecutionMode("unknown"), "auto");

  assert.equal(
    resolveThinkingEffortForModel("google", "gemini-3-flash-preview", "high"),
    "high"
  );
  assert.equal(
    resolveThinkingEffortForModel("google", "gemini-3-flash-preview", "maximum"),
    "medium"
  );
  assert.equal(resolveThinkingEffortForModel("openai", "gpt-4o-mini", "high"), null);
  assert.equal(resolveThinkingEffortForModel("openai", "o3-mini", "low"), "low");
});
