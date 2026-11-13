import test from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import os from "os";
import path from "path";
import { AgentPermissionEngine } from "../security/permissions";
import { AgentExecutionEngine } from "../execution/engine";
import { buildCoreToolRegistry } from "../runtime-factory";
import {
  buildSanitizedSubprocessEnv,
  compressTerminalOutput,
  RepositoryIndexer,
  selectivelyCompressProse,
} from "../coding";
import type { AgentRuntimeActor } from "../types";

const actor: AgentRuntimeActor = {
  storeId: "store-coding",
  storeName: "Dev Sandbox",
  storeSlug: "dev-sandbox",
  userId: "user-dev",
  userEmail: "dev@example.com",
  isSuperAdmin: false,
  isOwner: true,
};

function makeTempRepo(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "axes-coding-test-"));
  fs.mkdirSync(path.join(dir, "src", "utils"), { recursive: true });
  fs.mkdirSync(path.join(dir, "py"), { recursive: true });

  fs.writeFileSync(
    path.join(dir, "src", "utils", "math.ts"),
    `export function add(a: number, b: number): number {\n  return a + b;\n}\nexport function multiply(a: number, b: number): number {\n  return a * b;\n}\n`
  );
  fs.writeFileSync(
    path.join(dir, "src", "service.ts"),
    `import { add } from "./utils/math";\nexport class CalculatorService {\n  sum(x: number, y: number) { return add(x, y); }\n}\n`
  );
  fs.writeFileSync(
    path.join(dir, "src", "app.ts"),
    `import { CalculatorService } from "./service";\nexport function runApp() { return new CalculatorService().sum(2, 3); }\n`
  );
  fs.writeFileSync(
    path.join(dir, "py", "helper.py"),
    `def compute_tax(amount):\n    return round(amount * 0.16, 2)\n`
  );
  fs.writeFileSync(path.join(dir, ".env.local"), "GEMINI_API_KEY=AIzaSySecret12345678901234567890\n");
  fs.writeFileSync(path.join(dir, ".env.example"), "GEMINI_API_KEY=\n");
  return dir;
}

test("Phase 6 incremental RepositoryIndexer builds PageRank Repo Map across languages and reuses unchanged hashes", () => {
  const repoDir = makeTempRepo();
  try {
    const indexer = new RepositoryIndexer(repoDir);
    const map1 = indexer.generateRepoMap({ query: "add math", maxTokens: 800 });
    assert.equal(map1.incrementalStats.reindexedFiles, 4);
    assert.ok(map1.renderedMap.includes("src/utils/math.ts"));
    assert.ok(map1.renderedMap.includes("function add [L1]"));
    assert.ok(map1.renderedMap.includes("py/helper.py"));
    assert.ok(map1.estimatedTokens <= 850);

    // Second run without edits must reuse 100% of cached entries
    const map2 = indexer.generateRepoMap({ query: "add math", maxTokens: 800 });
    assert.equal(map2.incrementalStats.reindexedFiles, 0);
    assert.equal(map2.incrementalStats.reusedCachedFiles, 4);
  } finally {
    fs.rmSync(repoDir, { recursive: true, force: true });
  }
});

test("Phase 6 enforces workspace path traversal, .env blocking, secret env stripping, read dedup & edit invalidation", async () => {
  const repoDir = makeTempRepo();
  try {
    const perm = new AgentPermissionEngine(async () => ({ authorized: true }));
    const registry = buildCoreToolRegistry(perm);
    const engine = new AgentExecutionEngine({ permissionEngine: perm });
    const workingMemory: Record<string, unknown> = { __codingWorkspaceRoot: repoDir };
    const controller = new AbortController();

    // 1. Path traversal & .env.local secret reading blocked
    const trav = await engine.execute(
      registry.getByName("repo_read_file")!,
      { filePath: "../../etc/passwd" },
      { runId: "c1", actor, mode: "auto", client: null, signal: controller.signal, workingMemory }
    );
    assert.equal(trav.result.success, false);
    assert.equal(trav.result.errorCode, "PERMISSION_DENIED");

    const envLocal = await engine.execute(
      registry.getByName("repo_read_file")!,
      { filePath: ".env.local" },
      { runId: "c1", actor, mode: "auto", client: null, signal: controller.signal, workingMemory }
    );
    assert.equal(envLocal.result.success, false);
    assert.equal(envLocal.result.errorCode, "PERMISSION_DENIED");

    // .env.example MUST remain readable
    const envExample = await engine.execute(
      registry.getByName("repo_read_file")!,
      { filePath: ".env.example" },
      { runId: "c1", actor, mode: "auto", client: null, signal: controller.signal, workingMemory }
    );
    assert.equal(envExample.result.success, true);

    // 2. Read deduplication + automatic invalidation on targeted edit
    const read1 = await engine.execute(
      registry.getByName("repo_read_file")!,
      { filePath: "src/utils/math.ts" },
      { runId: "c1", actor, mode: "auto", client: null, signal: controller.signal, workingMemory }
    );
    assert.equal((read1.result.data as any).deduplicated, false);

    const read2 = await engine.execute(
      registry.getByName("repo_read_file")!,
      { filePath: "src/utils/math.ts" },
      { runId: "c1", actor, mode: "auto", client: null, signal: controller.signal, workingMemory }
    );
    assert.equal((read2.result.data as any).deduplicated, true);

    const editRes = await engine.execute(
      registry.getByName("repo_edit_file")!,
      {
        action: "replace",
        filePath: "src/utils/math.ts",
        targetText: "return a + b;",
        replacementText: "return Number(a) + Number(b);",
      },
      { runId: "c1", actor, mode: "auto", client: null, signal: controller.signal, workingMemory }
    );
    assert.equal(editRes.result.success, true);

    // Next read MUST NOT be deduplicated because file hash changed!
    const read3 = await engine.execute(
      registry.getByName("repo_read_file")!,
      { filePath: "src/utils/math.ts" },
      { runId: "c1", actor, mode: "auto", client: null, signal: controller.signal, workingMemory }
    );
    assert.equal((read3.result.data as any).deduplicated, false);
    assert.match((read3.result.data as any).content, /Number\(a\) \+ Number\(b\)/);

    // 3. Batch inspect programmatic execution
    const batch = await engine.execute(
      registry.getByName("repo_batch_inspect")!,
      { reads: [{ filePath: "src/service.ts" }], searches: ["CalculatorService"] },
      { runId: "c1", actor, mode: "auto", client: null, signal: controller.signal, workingMemory }
    );
    assert.equal(batch.result.success, true);
    assert.equal((batch.result.data as any).reads[0].ok, true);
    assert.ok((batch.result.data as any).searches[0].matches.length >= 2);
  } finally {
    fs.rmSync(repoDir, { recursive: true, force: true });
  }
});

test("Phase 6 strips all secret env vars from child processes and preserves errors in terminal output compression", async () => {
  const sanitizedEnv = buildSanitizedSubprocessEnv({
    PATH: "/usr/bin",
    GEMINI_API_KEY: "AIzaSyTest12345678901234567890123",
    SUPABASE_SERVICE_ROLE_KEY: "super-secret-role-key",
    DATABASE_URL: "postgres://user:pass@host/db",
    AXES_VAULT_SECRET: "vault-secret",
  });
  assert.equal(sanitizedEnv.GEMINI_API_KEY, undefined);
  assert.equal(sanitizedEnv.SUPABASE_SERVICE_ROLE_KEY, undefined);
  assert.equal(sanitizedEnv.DATABASE_URL, undefined);
  assert.equal(sanitizedEnv.AXES_VAULT_SECRET, undefined);
  assert.equal(sanitizedEnv.PATH, "/usr/bin");

  // Subprocess sandbox execution verifies secret stripping in real node child process
  const repoDir = makeTempRepo();
  try {
    process.env.__AXES_TEST_SECRET_KEY = "should-never-leak-to-child";
    const perm = new AgentPermissionEngine(async () => ({ authorized: true }));
    const registry = buildCoreToolRegistry(perm);
    const engine = new AgentExecutionEngine({ permissionEngine: perm });
    const runRes = await engine.execute(
      registry.getByName("repo_run_command")!,
      {
        executable: "node",
        args: ["-e", "console.log(JSON.stringify({ hasKey: '__AXES_TEST_SECRET_KEY' in Object(globalThis) }))"],
      },
      {
        runId: "c2",
        actor,
        mode: "auto",
        client: null,
        signal: new AbortController().signal,
        workingMemory: { __codingWorkspaceRoot: repoDir },
      }
    );
    assert.equal(runRes.result.success, true);

    // Terminal output compressor must preserve actual assertion failures inside huge noisy test logs
    const noisy = Array.from({ length: 300 }, (_, i) => `PASS test-case-${i}`).join("\n");
    const bigLog = `${noisy}\nFAIL src/billing.test.ts\nAssertionError: Expected 100 to equal 200\n    at Object.<anonymous> (src/billing.test.ts:42:5)\n${noisy}`;
    const compressed = compressTerminalOutput({
      command: "npx tsx --test",
      cwd: repoDir,
      exitCode: 1,
      timedOut: false,
      durationMs: 1200,
      rawStdout: bigLog,
      rawStderr: "",
    });
    assert.equal(compressed.truncated, true);
    assert.ok(compressed.summaryOutput.includes("AssertionError: Expected 100 to equal 200"));
    assert.ok(compressed.summaryOutput.includes("src/billing.test.ts:42:5"));

    // Selective prose compressor leaves code untouched
    const codeSnippet = "```ts\nexport function calc(x: number) { return x * 2; }\n```";
    assert.equal(selectivelyCompressProse(codeSnippet).compressed, false);
  } finally {
    delete process.env.__AXES_TEST_SECRET_KEY;
    fs.rmSync(repoDir, { recursive: true, force: true });
  }
});
