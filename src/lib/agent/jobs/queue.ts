import type { SupabaseClient } from "@supabase/supabase-js";
import { AgentAuthError, isFounderOwnerEmail } from "@/lib/agent/auth/rbac";
import type { OrchestratorEngine } from "@/lib/agent/orchestrator/engine";
import { AgentRunService } from "@/lib/agent/runtime/run-service";
import type { AgentIdentity, AgentRoleMode } from "@/lib/agent/types";

export interface AgentJobRecord {
  id: string;
  store_id: string | null;
  role_mode: AgentRoleMode;
  job_type: string;
  playbook_slug: string | null;
  title: string;
  prompt: string;
  schedule_cron: string | null;
  status: "PENDING" | "RUNNING" | "AWAITING_APPROVAL" | "COMPLETED" | "FAILED" | "CANCELLED";
  result_json: Record<string, unknown> | null;
  last_error: string | null;
  attempts: number;
  max_attempts: number;
  next_run_at: string;
  last_run_at: string | null;
  created_at: string;
}

export function computeNextCronRun(cronRaw: string, fromMs = Date.now()): string | null {
  const expr = cronRaw.trim().toLowerCase();
  if (!expr) return null;
  if (expr === "@hourly" || expr === "hourly") {
    return new Date(fromMs + 60 * 60 * 1000).toISOString();
  }
  if (expr === "@daily" || expr === "daily") {
    return new Date(fromMs + 24 * 60 * 60 * 1000).toISOString();
  }
  if (expr === "@weekly" || expr === "weekly") {
    return new Date(fromMs + 7 * 24 * 60 * 60 * 1000).toISOString();
  }
  const everyMin = expr.match(/^\*\/(\d+)/);
  if (everyMin) {
    const mins = Math.max(5, Math.min(1440, Number(everyMin[1])));
    return new Date(fromMs + mins * 60 * 1000).toISOString();
  }
  return new Date(fromMs + 24 * 60 * 60 * 1000).toISOString();
}

export class AgentJobQueue {
  constructor(private supabase: SupabaseClient) {}

  async list(identity: AgentIdentity, limit = 30): Promise<AgentJobRecord[]> {
    if (identity.roleMode === "PUBLIC_SHOPPER") {
      throw new AgentAuthError("Forbidden: public shoppers cannot view background jobs.", 403, "FORBIDDEN");
    }

    let query = this.supabase
      .from("agent_jobs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (identity.roleMode !== "FOUNDER_OWNER") {
      query = query.eq("store_id", identity.storeId!);
    } else if (identity.storeId) {
      query = query.or(`store_id.eq.${identity.storeId},store_id.is.null`);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data || []) as AgentJobRecord[];
  }

  async enqueue(
    identity: AgentIdentity,
    input: {
      title: string;
      prompt: string;
      playbookSlug?: string | null;
      scheduleCron?: string | null;
      delayMinutes?: number;
      globalFounderScope?: boolean;
    }
  ): Promise<AgentJobRecord> {
    if (identity.roleMode === "PUBLIC_SHOPPER") {
      throw new AgentAuthError("Forbidden: public shoppers cannot enqueue jobs.", 403, "FORBIDDEN");
    }

    const useNullStore =
      identity.roleMode === "FOUNDER_OWNER" &&
      (input.globalFounderScope || !identity.storeId);

    const storeId = useNullStore ? null : identity.storeId;
    if (!useNullStore && !storeId) {
      throw new AgentAuthError("Missing active store context.", 400, "MISSING_STORE");
    }

    const delayMs = Math.max(0, Math.min(10080, input.delayMinutes || 0)) * 60 * 1000;
    const nextRunAt = new Date(Date.now() + delayMs).toISOString();

    const { data, error } = await this.supabase
      .from("agent_jobs")
      .insert({
        store_id: storeId,
        created_by: identity.userId,
        role_mode: identity.roleMode,
        job_type: input.playbookSlug ? "playbook" : "task",
        playbook_slug: input.playbookSlug || null,
        title: input.title.trim(),
        prompt: input.prompt.trim(),
        schedule_cron: input.scheduleCron?.trim() || null,
        status: "PENDING",
        next_run_at: nextRunAt,
      })
      .select("*")
      .single();

    if (error || !data) throw new Error(error?.message || "Failed creating background job.");
    return data as AgentJobRecord;
  }

  async cancel(identity: AgentIdentity, jobId: string): Promise<void> {
    const { data: job } = await this.supabase
      .from("agent_jobs")
      .select("id, store_id, role_mode")
      .eq("id", jobId)
      .maybeSingle();

    if (!job) throw new AgentAuthError("Background job not found.", 404, "NOT_FOUND");
    if (
      identity.roleMode !== "FOUNDER_OWNER" &&
      job.store_id !== identity.storeId
    ) {
      throw new AgentAuthError("Forbidden: cannot cancel another store's job.", 403, "FORBIDDEN");
    }

    const { error } = await this.supabase
      .from("agent_jobs")
      .update({ status: "CANCELLED", updated_at: new Date().toISOString() })
      .eq("id", jobId);
    if (error) throw new Error(error.message);
  }

  /**
   * Executes due PENDING jobs using strict privilege verification from the stored creator identity.
   */
  async processDueJobs(options: {
    limit?: number;
    storeIdFilter?: string | null;
    customStepStreamer?: Parameters<OrchestratorEngine["run"]>[0]["customStepStreamer"];
  } = {}): Promise<{
    processed: number;
    results: Array<{ jobId: string; status: string; runId?: string; summary?: string; error?: string }>;
  }> {
    const nowIso = new Date().toISOString();
    let query = this.supabase
      .from("agent_jobs")
      .select("*")
      .eq("status", "PENDING")
      .lte("next_run_at", nowIso)
      .order("next_run_at", { ascending: true })
      .limit(options.limit || 5);

    if (options.storeIdFilter) {
      query = query.eq("store_id", options.storeIdFilter);
    }

    const { data: dueJobs, error } = await query;
    if (error) throw new Error(error.message);

    const results: Array<{
      jobId: string;
      status: string;
      runId?: string;
      summary?: string;
      error?: string;
    }> = [];

    const service = new AgentRunService(this.supabase);

    for (const raw of dueJobs || []) {
      const job = raw as AgentJobRecord;
      if ((job.attempts || 0) >= (job.max_attempts || 3)) {
        await this.supabase
          .from("agent_jobs")
          .update({ status: "FAILED", last_error: "Exceeded max retry attempts.", updated_at: nowIso })
          .eq("id", job.id);
        results.push({ jobId: job.id, status: "FAILED", error: "Exceeded max retry attempts." });
        continue;
      }

      // Claim atomically
      const { data: claimed } = await this.supabase
        .from("agent_jobs")
        .update({
          status: "RUNNING",
          attempts: (job.attempts || 0) + 1,
          last_run_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id)
        .eq("status", "PENDING")
        .select("*")
        .maybeSingle();

      if (!claimed) continue;

      try {
        // Re-verify creator's true privilege cleanly (never trust stale role_mode alone without checking FOUNDER allowlist if created_by present)
        let effectiveMode: AgentRoleMode =
          job.role_mode === "FOUNDER_OWNER" ? "FOUNDER_OWNER" : "PUBLIC_MERCHANT";

        let creatorEmail: string | null = null;
        if (raw.created_by) {
          const authRes = await this.supabase.auth?.admin?.getUserById?.(String(raw.created_by)).catch(() => null);
          creatorEmail = authRes?.data?.user?.email || null;
          if (effectiveMode === "FOUNDER_OWNER" && creatorEmail && !isFounderOwnerEmail(creatorEmail)) {
            effectiveMode = "PUBLIC_MERCHANT";
          }
        }

        const jobIdentity: AgentIdentity = {
          roleMode: effectiveMode,
          userId: raw.created_by ? String(raw.created_by) : null,
          userEmail: creatorEmail,
          customerId: null,
          customerEmail: null,
          storeId: job.store_id,
          storeName: job.store_id ? "Store" : "Axes Hub Platform",
          storeSlug: null,
          isSuperAdmin: effectiveMode === "FOUNDER_OWNER",
          founderMfaVerified: effectiveMode === "FOUNDER_OWNER",
          merchantRole: "owner",
          authSource: "cookie",
        };

        const outcome = await service.executeRun({
          identity: jobIdentity,
          supabase: this.supabase,
          message: job.prompt,
          executionMode: "auto",
          customStepStreamer: options.customStepStreamer,
        });

        const nextCronAt = job.schedule_cron ? computeNextCronRun(job.schedule_cron) : null;
        const finalJobStatus =
          outcome.status === "AWAITING_APPROVAL"
            ? "AWAITING_APPROVAL"
            : nextCronAt
            ? "PENDING"
            : "COMPLETED";

        await this.supabase
          .from("agent_jobs")
          .update({
            status: finalJobStatus,
            next_run_at: nextCronAt || job.next_run_at,
            result_json: {
              runId: outcome.runId,
              threadId: outcome.threadId,
              summary: outcome.finalText.slice(0, 600),
              approvalId: outcome.approvalId || null,
            },
            last_error: null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", job.id);

        if (job.store_id) {
          await this.supabase
            .from("axes_agent_notifications")
            .insert({
              store_id: job.store_id,
              title:
                outcome.status === "AWAITING_APPROVAL"
                  ? `Approval Required: ${job.title}`
                  : `Background Job Done: ${job.title}`,
              message: outcome.finalText.slice(0, 240),
              type: outcome.status === "AWAITING_APPROVAL" ? "warning" : "info",
              action_url: "/dashboard/agent",
            })
            .then(
              () => {},
              () => {}
            );
        }

        results.push({
          jobId: job.id,
          status: finalJobStatus,
          runId: outcome.runId,
          summary: outcome.finalText,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Job execution failed.";
        const willRetry = (job.attempts || 0) + 1 < (job.max_attempts || 3);
        await this.supabase
          .from("agent_jobs")
          .update({
            status: willRetry ? "PENDING" : "FAILED",
            next_run_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
            last_error: msg,
            updated_at: new Date().toISOString(),
          })
          .eq("id", job.id);

        results.push({
          jobId: job.id,
          status: willRetry ? "PENDING" : "FAILED",
          error: msg,
        });
      }
    }

    return { processed: results.length, results };
  }
}
