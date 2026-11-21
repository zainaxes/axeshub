"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import {
  FlowService,
  Workflow,
  WorkflowStatus,
  WorkflowNode,
  WorkflowEdge,
} from "@/lib/apps/flow/service";

async function verifyInstallation(storeId?: string) {
  const { storeId: ctxStoreId, client, ctx } = await getStoreAndClient();
  const targetStoreId = storeId || ctxStoreId;
  const appService = new AppMarketService(client);
  const installed = await appService.isAppInstalled(targetStoreId, "flow");
  if (!installed) {
    throw new Error("Flow application is not installed on this store");
  }
  return { supabase: client, appService, storeId: targetStoreId, userId: ctx.userId };
}

export async function getFlowOverviewAction(storeId?: string) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new FlowService(supabase);
    const [workflows, analytics] = await Promise.all([
      service.getWorkflows(targetStoreId),
      service.getFlowAnalytics(targetStoreId),
    ]);
    const templates = FlowService.getTemplates();

    return {
      success: true as const,
      workflows,
      analytics,
      templates,
    };
  } catch (error: any) {
    return { success: false as const, error: error.message };
  }
}

export async function createWorkflowAction(
  storeId: string,
  params: {
    name: string;
    description?: string | null;
    triggerEvent: string;
    nodes?: WorkflowNode[];
    edges?: WorkflowEdge[];
  }
): Promise<
  | { success: true; workflow: Workflow }
  | { success: false; error: string; workflow?: undefined }
> {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new FlowService(supabase);
    const workflow = await service.createWorkflow(targetStoreId, params);
    return { success: true, workflow };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function updateWorkflowAction(
  storeId: string,
  workflowId: string,
  params: Partial<{
    name: string;
    description: string | null;
    status: WorkflowStatus;
    is_globally_paused: boolean;
  }>
): Promise<
  | { success: true; workflow: Workflow }
  | { success: false; error: string; workflow?: undefined }
> {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new FlowService(supabase);
    const workflow = await service.updateWorkflow(targetStoreId, workflowId, params);
    return { success: true, workflow };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function testTriggerWorkflowAction(
  storeId: string,
  workflowId: string,
  contextData: Record<string, any>
): Promise<
  | { success: true; executedStepsCount: number; actionsDispatched: any[] }
  | { success: false; error: string; executedStepsCount?: undefined; actionsDispatched?: undefined }
> {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new FlowService(supabase);
    const res = await service.enrollAndExecute(targetStoreId, {
      workflowId,
      contextData,
      idempotencyKey: `test-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    });
    return {
      success: true,
      executedStepsCount: res.executedStepsCount,
      actionsDispatched: res.actionsDispatched,
    };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
