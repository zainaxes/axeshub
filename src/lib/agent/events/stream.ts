import crypto from "crypto";
import type { AgentStreamEvent, AgentStreamEventType } from "../types";

export type StreamListener = (event: AgentStreamEvent) => void;

/**
 * Typed Event & Streaming Manager supporting real-time SSE emission
 * plus sequence-ordered replay (`afterSeq`) from durable storage.
 */
export class AgentEventManager {
  private listeners = new Map<string, Set<StreamListener>>();
  private counters = new Map<string, number>();

  nextSeq(runId: string, initialSeq = 0): number {
    const next = (this.counters.get(runId) ?? initialSeq) + 1;
    this.counters.set(runId, next);
    return next;
  }

  seedSeq(runId: string, currentMaxSeq: number): void {
    const existing = this.counters.get(runId) ?? 0;
    if (currentMaxSeq > existing) {
      this.counters.set(runId, currentMaxSeq);
    }
  }

  subscribe(runId: string, listener: StreamListener): () => void {
    let set = this.listeners.get(runId);
    if (!set) {
      set = new Set();
      this.listeners.set(runId, set);
    }
    set.add(listener);
    return () => {
      set?.delete(listener);
      if (set?.size === 0) {
        this.listeners.delete(runId);
      }
    };
  }

  createEvent(
    runId: string,
    storeId: string,
    type: AgentStreamEventType,
    payload: Record<string, unknown>
  ): AgentStreamEvent {
    const event: AgentStreamEvent = {
      id: crypto.randomUUID(),
      runId,
      storeId,
      seq: this.nextSeq(runId),
      type,
      payload,
      createdAt: new Date().toISOString(),
    };

    const set = this.listeners.get(runId);
    if (set) {
      for (const listener of set) {
        try {
          listener(event);
        } catch {
          // Listener failure must never crash orchestrator
        }
      }
    }

    return event;
  }
}

export function formatSseChunk(event: AgentStreamEvent): string {
  return `id: ${event.seq}\nevent: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
}

export function createSseResponseStream(params: {
  runId: string;
  eventManager: AgentEventManager;
  initialEvents?: AgentStreamEvent[];
  isTerminal?: () => boolean;
}): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  return new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (evt: AgentStreamEvent) => {
        try {
          controller.enqueue(encoder.encode(formatSseChunk(evt)));
          if (
            evt.type === "run.completed" ||
            evt.type === "run.cancelled" ||
            evt.type === "run.error" ||
            evt.type === "approval.required" ||
            evt.type === "run.paused"
          ) {
            cleanup();
            controller.close();
          }
        } catch {
          cleanup();
        }
      };

      const cleanup = () => {
        if (heartbeat) {
          clearInterval(heartbeat);
          heartbeat = null;
        }
        if (unsubscribe) {
          unsubscribe();
          unsubscribe = null;
        }
      };

      for (const past of params.initialEvents || []) {
        controller.enqueue(encoder.encode(formatSseChunk(past)));
      }

      if (params.isTerminal?.()) {
        cleanup();
        controller.close();
        return;
      }

      unsubscribe = params.eventManager.subscribe(params.runId, send);
      heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: keepalive ${Date.now()}\n\n`));
        } catch {
          cleanup();
        }
      }, 15000);
    },
    cancel() {
      if (heartbeat) clearInterval(heartbeat);
      if (unsubscribe) unsubscribe();
    },
  });
}
