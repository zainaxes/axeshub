import test from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import os from "os";
import path from "path";
import {
  registerCompanionConnection,
  unregisterCompanionConnection,
  type CompanionConnectionHandle,
  type CompanionTaskMessage,
  type CompanionResponseMessage,
} from "../execution/local-transport";
import { buildCoreToolRegistry } from "../runtime-factory";
import { AgentPermissionEngine } from "../security/permissions";
import { AgentExecutionEngine } from "../execution/engine";
import { readWorkspaceFileSlice, executeSandboxedCommand } from "../coding/sandbox";
import type { AgentRuntimeActor, AgentToolExecutionContext } from "../types";

const testActor: AgentRuntimeActor = {
  storeId: "store-parity-local",
  storeName: "Parity Store",
  storeSlug: "parity-store",
  userId: "user-parity",
  userEmail: "parity@example.com",
  isSuperAdmin: false,
  isOwner: true,
};

function createLocalTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "axes-companion-test-"));
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "local-app", version: "1.0.0" }));
  fs.writeFileSync(path.join(dir, "hello.txt"), "Line 1: Local companion execution\nLine 2: Parity verified\n");
  return dir;
}

test("Phase 7 Parity — Coding tool fails cleanly when no companion is online", async () => {
  const permissionEngine = new AgentPermissionEngine();
  const registry = buildCoreToolRegistry(permissionEngine);
  const executionEngine = new AgentExecutionEngine({ permissionEngine });

  const readFileTool = registry.getByName("coding.repo_read_file")!;
  const ctx: AgentToolExecutionContext = {
    runId: "run-offline",
    actor: testActor,
    mode: "auto",
    client: {},
    signal: new AbortController().signal,
    workingMemory: {}, // No test override
  };

  const res = await executionEngine.execute(readFileTool, { filePath: "hello.txt" }, ctx);
  assert.equal(res.result.success, false);
  assert.match(res.result.message, /Developer Settings → Agent Devices/i);
});

test("Phase 7 Parity — Tool dispatches to connected companion, executes locally & returns result", async () => {
  const localWorkspace = createLocalTempDir();
  const deviceId = "device-parity-1";
  const storeId = testActor.storeId;

  const subscribers = new Set<(res: CompanionResponseMessage) => void>();

  // Mock companion running locally on user's computer
  const companionHandle: CompanionConnectionHandle = {
    deviceId,
    storeId,
    userId: testActor.userId,
    connectedAt: new Date().toISOString(),
    send: (msg: CompanionTaskMessage) => {
      if (msg.type === "tool_execute") {
        if (msg.toolName === "coding.repo_read_file") {
          try {
            const out = readWorkspaceFileSlice({
              workspaceRoot: localWorkspace,
              filePath: (msg.args as any).filePath,
            });
            for (const sub of Array.from(subscribers)) {
              sub({
                id: msg.id,
                type: "tool_result",
                result: {
                  success: true,
                  message: `Read ${out.relPath}`,
                  data: out,
                },
              });
            }
          } catch (err) {
            for (const sub of Array.from(subscribers)) {
              sub({
                id: msg.id,
                type: "error",
                error: err instanceof Error ? err.message : String(err),
              });
            }
          }
        }
      }
    },
    close: () => {},
    subscribe: (fn) => {
      subscribers.add(fn);
      return () => subscribers.delete(fn);
    },
  };

  registerCompanionConnection(companionHandle);

  try {
    const permissionEngine = new AgentPermissionEngine();
    const registry = buildCoreToolRegistry(permissionEngine);
    const executionEngine = new AgentExecutionEngine({ permissionEngine });

    const readFileTool = registry.getByName("coding.repo_read_file")!;
    const ctx: AgentToolExecutionContext = {
      runId: "run-online",
      actor: testActor,
      mode: "auto",
      client: {},
      signal: new AbortController().signal,
      workingMemory: {},
    };

    const res = await executionEngine.execute(readFileTool, { filePath: "hello.txt" }, ctx);
    assert.equal(res.result.success, true);
    assert.match(res.result.message, /Read hello\.txt/i);
    assert.match((res.result.data as any).content, /Local companion execution/);
  } finally {
    unregisterCompanionConnection(deviceId);
    fs.rmSync(localWorkspace, { recursive: true, force: true });
  }
});
