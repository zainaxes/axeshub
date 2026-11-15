import type { AgentPersistenceRepository } from "../persistence/repository";
import type { AgentRunRecord } from "../types";

/**
 * Persistent Task Manager:
 * - Tracks live AbortControllers for cooperative local run cancellation
 * - Persists durable run records & checkpoints to repository
 * - Supports cancelling both in-flight runs and waiting-approval runs
 */
export class PersistentTaskManager {
  private activeControllers: Map<string, AbortController>;

  constructor(
    private repo: AgentPersistenceRepository,
    controllers?: Map<string, AbortController>
  ) {
    this.activeControllers = controllers || new Map<string, AbortController>();
  }

  registerController(runId: string): AbortController {
    const controller = new AbortController();
    this.activeControllers.set(runId, controller);
    return controller;
  }

  releaseController(runId: string): void {
    this.activeControllers.delete(runId);
  }

  async createRun(run: AgentRunRecord): Promise<AgentRunRecord> {
    return this.repo.createRun(run);
  }

  async getRun(storeId: string, runId: string): Promise<AgentRunRecord | null> {
    return this.repo.getRun(storeId, runId);
  }

  async updateRun(
    storeId: string,
    runId: string,
    patch: Partial<AgentRunRecord>
  ): Promise<AgentRunRecord | null> {
    return this.repo.updateRun(storeId, runId, patch);
  }

  async listRuns(storeId: string, limit = 30): Promise<AgentRunRecord[]> {
    return this.repo.listRuns(storeId, limit);
  }

  async requestCancel(storeId: string, runId: string): Promise<AgentRunRecord | null> {
    const run = await this.repo.getRun(storeId, runId);
    if (!run) return null;

    const controller = this.activeControllers.get(runId);
    if (controller && !controller.signal.aborted) {
      controller.abort(new Error("Run cancelled by user."));
    }

    const isTerminal =
      run.status === "completed" || run.status === "failed" || run.status === "cancelled";
    if (isTerminal) return run;

    const nextStatus = run.status === "waiting_approval" || run.status === "queued"
      ? "cancelled"
      : run.status;

    return this.repo.updateRun(storeId, runId, {
      cancelRequested: true,
      status: nextStatus,
      ...(nextStatus === "cancelled" ? { completedAt: new Date().toISOString() } : {}),
    });
  }

  async isCancelRequested(storeId: string, runId: string): Promise<boolean> {
    const local = this.activeControllers.get(runId);
    if (local?.signal.aborted) return true;
    const row = await this.repo.getRun(storeId, runId);
    return Boolean(row?.cancelRequested || row?.status === "cancelled");
  }

  async requestPause(storeId: string, runId: string): Promise<AgentRunRecord | null> {
    const run = await this.repo.getRun(storeId, runId);
    if (!run) return null;

    if (run.status === "completed" || run.status === "failed" || run.status === "cancelled") {
      return run;
    }

    return this.repo.updateRun(storeId, runId, {
      pauseRequested: true,
      status: "pausing",
    });
  }

  async isPauseRequested(storeId: string, runId: string): Promise<boolean> {
    const row = await this.repo.getRun(storeId, runId);
    return Boolean(row?.pauseRequested || row?.status === "pausing" || row?.status === "paused");
  }

  async markRunPaused(
    storeId: string,
    runId: string,
    checkpoint?: Record<string, unknown>
  ): Promise<AgentRunRecord | null> {
    return this.repo.updateRun(storeId, runId, {
      status: "paused",
      pauseRequested: false,
      ...(checkpoint ? { checkpoint: checkpoint as any } : {}),
    });
  }

  async resumeRunExecution(storeId: string, runId: string): Promise<AgentRunRecord | null> {
    return this.repo.updateRun(storeId, runId, {
      status: "running",
      pauseRequested: false,
    });
  }
}
