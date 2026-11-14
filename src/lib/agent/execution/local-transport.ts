import crypto from "crypto";
import type { AgentToolResult } from "../types";
import type { AgentDeviceRecord } from "../devices/device-manager";

export interface CompanionTaskMessage {
  id: string;
  type: "tool_execute" | "cancel" | "ping";
  toolName?: string;
  args?: Record<string, unknown>;
  timeoutMs?: number;
}

export interface CompanionResponseMessage {
  id: string;
  type: "tool_result" | "tool_progress" | "pong" | "error";
  result?: AgentToolResult;
  progressMessage?: string;
  error?: string;
}

export type CompanionEventSubscriber = (res: CompanionResponseMessage) => void;

export interface CompanionConnectionHandle {
  deviceId: string;
  storeId: string;
  userId: string;
  connectedAt: string;
  send: (msg: CompanionTaskMessage) => void;
  close: () => void;
  subscribe: (handler: CompanionEventSubscriber) => () => void;
}

// In-memory active live companion connection registry on the control plane
const activeConnections = new Map<string, CompanionConnectionHandle>();
const storeDeviceMap = new Map<string, string>(); // storeId -> deviceId

export function registerCompanionConnection(handle: CompanionConnectionHandle): void {
  activeConnections.set(handle.deviceId, handle);
  storeDeviceMap.set(handle.storeId, handle.deviceId);
}

export function unregisterCompanionConnection(deviceId: string): void {
  const handle = activeConnections.get(deviceId);
  if (handle) {
    storeDeviceMap.delete(handle.storeId);
    activeConnections.delete(deviceId);
  }
}

export function getActiveCompanionConnection(storeId: string): CompanionConnectionHandle | undefined {
  const deviceId = storeDeviceMap.get(storeId);
  if (!deviceId) return undefined;
  return activeConnections.get(deviceId);
}

export function isStoreCompanionOnline(storeId: string): boolean {
  return Boolean(getActiveCompanionConnection(storeId));
}

/**
 * Dispatches a tool execution to the connected local companion over the authenticated live transport.
 * Enforces timeout, cancellation, and response parsing.
 */
export async function executeToolOnLocalCompanion(params: {
  storeId: string;
  toolName: string;
  args: Record<string, unknown>;
  timeoutMs?: number;
  signal?: AbortSignal;
  onProgress?: (text: string) => void;
}): Promise<AgentToolResult> {
  const { storeId, toolName, args, timeoutMs = 60_000, signal, onProgress } = params;
  const connection = getActiveCompanionConnection(storeId);

  if (!connection) {
    return {
      success: false,
      errorCode: "NOT_FOUND",
      message:
        "No connected Axes Agent Desktop Companion detected. " +
        "Please install and connect your desktop companion in Developer Settings → Agent Devices to execute local code and terminal operations.",
    };
  }

  const taskId = crypto.randomUUID();
  const requestMsg: CompanionTaskMessage = {
    id: taskId,
    type: "tool_execute",
    toolName,
    args,
    timeoutMs,
  };

  return new Promise((resolve) => {
    let settled = false;
    const timeoutHandle = setTimeout(() => {
      if (!settled) {
        settled = true;
        unsubscribe();
        resolve({
          success: false,
          errorCode: "TIMEOUT",
          message: `Local tool "${toolName}" timed out after ${timeoutMs}ms.`,
        });
      }
    }, timeoutMs + 2000);

    const onAbort = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timeoutHandle);
        unsubscribe();
        try {
          connection.send({ id: taskId, type: "cancel" });
        } catch {}
        resolve({
          success: false,
          errorCode: "TIMEOUT",
          message: `Local tool "${toolName}" was cancelled.`,
        });
      }
    };

    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    const unsubscribe = connection.subscribe((res) => {
      if (res.id !== taskId) return;

      if (res.type === "tool_progress" && res.progressMessage && onProgress) {
        onProgress(res.progressMessage);
        return;
      }

      if (res.type === "tool_result" && res.result) {
        if (!settled) {
          settled = true;
          clearTimeout(timeoutHandle);
          if (signal) signal.removeEventListener("abort", onAbort);
          unsubscribe();
          resolve(res.result);
        }
      } else if (res.type === "error") {
        if (!settled) {
          settled = true;
          clearTimeout(timeoutHandle);
          if (signal) signal.removeEventListener("abort", onAbort);
          unsubscribe();
          resolve({
            success: false,
            errorCode: "INTERNAL_ERROR",
            message: res.error || `Execution failed on companion for ${toolName}.`,
          });
        }
      }
    });

    try {
      connection.send(requestMsg);
    } catch (err) {
      if (!settled) {
        settled = true;
        clearTimeout(timeoutHandle);
        if (signal) signal.removeEventListener("abort", onAbort);
        unsubscribe();
        resolve({
          success: false,
          errorCode: "EXTERNAL_ERROR",
          message: `Failed to transmit tool execution to companion: ${err instanceof Error ? err.message : String(err)}`,
        });
      }
    }
  });
}
