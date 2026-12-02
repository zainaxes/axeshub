import { z } from "zod";
import { defineAgentTool } from "@/lib/agent/tools/registry";
import type { AgentToolDefinition } from "@/lib/agent/types";

export function buildAutomationsTools(): AgentToolDefinition[] {
  const listJobs = defineAgentTool({
    name: "automations_list_jobs",
    pack: "automations",
    description: "List scheduled or queued background agent jobs.",
    inputSchema: z.object({
      status: z
        .enum(["PENDING", "RUNNING", "AWAITING_APPROVAL", "COMPLETED", "FAILED", "CANCELLED"])
        .optional(),
      limit: z.number().int().min(1).max(20).default(10),
    }),
    riskTier: 0,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    idempotent: true,
    uiComponentType: "data_card",
    execute: async (ctx, args) => {
      let req = ctx.supabase
        .from("agent_jobs")
        .select("id, title, playbook_slug, status, schedule_cron, next_run_at, last_run_at")
        .order("created_at", { ascending: false })
        .limit(args.limit);

      if (ctx.identity.roleMode !== "FOUNDER_OWNER") {
        if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
        req = req.eq("store_id", ctx.storeId);
      } else if (ctx.storeId) {
        req = req.or(`store_id.eq.${ctx.storeId},store_id.is.null`);
      }

      if (args.status) req = req.eq("status", args.status);
      const { data, error } = await req;
      if (error) return { success: false, summary: error.message, error: error.message };
      return {
        success: true,
        summary: `Loaded ${(data || []).length} background job(s).`,
        data: { jobs: data || [] },
      };
    },
  });

  const scheduleJob = defineAgentTool({
    name: "automations_schedule_job",
    pack: "automations",
    description:
      "Queue a background autonomous agent job or recurring briefing (runs asynchronously via `agent_jobs`).",
    inputSchema: z.object({
      title: z.string().min(3).max(120),
      prompt: z.string().min(5).max(2000),
      playbookSlug: z.string().max(64).optional(),
      scheduleCron: z.string().max(64).optional(),
      delayMinutes: z.number().int().min(0).max(10080).default(0),
    }),
    riskTier: 1,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    idempotent: false,
    captureBeforeSnapshot: async () => ({
      entityType: "agent_jobs_create",
      entityIds: [],
      records: [],
      capturedAt: new Date().toISOString(),
    }),
    applyRollback: async (ctx, _snap, _args, afterSnapshot) => {
      const id = typeof afterSnapshot?.createdJobId === "string" ? afterSnapshot.createdJobId : "";
      if (!id) return { success: false, summary: "Missing job ID.", error: "Missing id" };
      await ctx.supabase.from("agent_jobs").update({ status: "CANCELLED" }).eq("id", id);
      return { success: true, summary: "Cancelled queued background job." };
    },
    execute: async (ctx, args) => {
      const nextRunAt = new Date(Date.now() + args.delayMinutes * 60 * 1000).toISOString();
      const { data, error } = await ctx.supabase
        .from("agent_jobs")
        .insert({
          store_id: ctx.identity.roleMode === "FOUNDER_OWNER" && !ctx.storeId ? null : ctx.storeId,
          created_by: ctx.identity.userId,
          role_mode: ctx.identity.roleMode,
          job_type: args.playbookSlug ? "playbook" : "task",
          playbook_slug: args.playbookSlug || null,
          title: args.title.trim(),
          prompt: args.prompt.trim(),
          schedule_cron: args.scheduleCron?.trim() || null,
          status: "PENDING",
          next_run_at: nextRunAt,
        })
        .select("id, title, status, next_run_at")
        .single();

      if (error || !data) return { success: false, summary: error?.message || "Job schedule failed.", error: error?.message };
      return {
        success: true,
        summary: `Queued background job "${data.title}".`,
        data: { job: data, createdJobId: data.id },
        uiComponentType: "action_result",
        uiPayload: {
          title: `Background Job Queued: ${data.title}`,
          detail: `Scheduled for ${data.next_run_at}`,
          status: "success",
        },
      };
    },
  });

  return [listJobs, scheduleJob];
}
