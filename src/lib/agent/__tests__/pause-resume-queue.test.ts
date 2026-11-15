import test from "node:test";
import assert from "node:assert/strict";
import { AgentOrchestrator } from "../orchestrator";
import { AgentTaskManager } from "../tasks/manager";
import { InMemoryAgentRepository } from "../persistence/repository";
import { AgentToolRegistry } from "../tools/registry";
import { AgentModelCapability, AgentRunStatus } from "../types";

// Mock model adapter for multi-turn execution with tool calls
const mockModelCapability: AgentModelCapability = {
  model: "gpt-4o",
  provider: "openai",
  contextWindow: 128000,
  maxOutputTokens: 4096,
  supportsStreaming: true,
  supportsToolCalling: true,
  supportsVision: true,
  costPer1kPromptTokens: 0.005,
  costPer1kCompletionTokens: 0.015,
};

test("Agent Orchestrator: Pause, Checkpoint, and Resume Workflow", async () => {
  const repository = new InMemoryAgentRepository();
  const taskManager = new AgentTaskManager(repository);
  const toolRegistry = new AgentToolRegistry();

  let toolExecutionCount = 0;

  // Register a mock tool
  toolRegistry.registerTool({
    name: "inspect_code",
    description: "Inspects code files",
    parameters: {
      type: "object",
      properties: { path: { type: "string" } },
      required: ["path"],
    },
    requiresApproval: false,
    timeoutMs: 5000,
    execute: async () => {
      toolExecutionCount++;
      return { status: "success", lines: 42 };
    },
  });

  let stepCounter = 0;

  const mockProvider = {
    name: "openai",
    complete: async () => {
      stepCounter++;
      if (stepCounter === 1) {
        // Return a tool call to run
        return {
          content: "Let me inspect the code first.",
          toolCalls: [
            {
              id: "tc_1",
              name: "inspect_code",
              arguments: { path: "src/index.ts" },
            },
          ],
          usage: { promptTokens: 10, completionTokens: 10, totalTokens: 20 },
        };
      }
      return {
        content: "Inspection complete. Everything looks clean.",
        usage: { promptTokens: 10, completionTokens: 10, totalTokens: 20 },
      };
    },
    stream: async () => {
      throw new Error("Stream not used in this test");
    },
    getModelCapability: () => mockModelCapability,
  };

  const orchestrator = new AgentOrchestrator(
    repository,
    toolRegistry,
    mockProvider as any,
    taskManager
  );

  // 1. Create a task run
  const run = await orchestrator.startRun({
    storeId: "store-123",
    conversationId: "conv-456",
    goal: "Verify repository code quality",
    model: "gpt-4o",
  });

  assert.ok(run.id, "Run ID must be generated");

  // 2. Request a pause on this run
  const pauseResult = await orchestrator.pauseRun(run.id);
  assert.equal(pauseResult.success, true, "Pause request should succeed");

  const runAfterPause = await taskManager.getRun(run.id);
  assert.equal(runAfterPause?.pauseRequested, true, "pauseRequested flag should be set");

  // 3. Mark run paused simulating safe checkpoint boundary
  await taskManager.markRunPaused(run.id, { step: 1, lastTool: "inspect_code" });
  const pausedRun = await taskManager.getRun(run.id);
  assert.equal(pausedRun?.status, "paused", "Run status must be 'paused'");
  assert.equal((pausedRun?.checkpointState as any)?.step, 1, "Checkpoint state must be stored");

  // 4. Resume the paused run
  const resumeResult = await orchestrator.resumeRun(run.id, "Please continue after pause");
  assert.equal(resumeResult.success, true, "Resume request must succeed");

  const resumedRun = await taskManager.getRun(run.id);
  assert.equal(resumedRun?.pauseRequested, false, "pauseRequested must be cleared on resume");
});

test("Agent Tool Registry: null/undefined safety on getByName", () => {
  const registry = new AgentToolRegistry();
  assert.equal(registry.getByName(undefined as any), undefined);
  assert.equal(registry.getByName(null as any), undefined);
  assert.equal(registry.getByName("non_existent_tool"), undefined);
});
