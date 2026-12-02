import type { SupabaseClient } from "@supabase/supabase-js";
import { redactSecrets } from "@/lib/agent/auth/rbac";
import type { TypedStreamEvent, TypedStreamEventInput } from "@/lib/agent/types";

interface ActiveRunBuffer {
  events: TypedStreamEvent[];
  subscribers: Set<(event: TypedStreamEvent) => void>;
  abortController: AbortController;
  closed: boolean;
  nextSeq: number;
}

const activeRuns = new Map<string, ActiveRunBuffer>();
const MAX_RING_BUFFER_EVENTS = 500;

export function formatSseChunk(event: TypedStreamEvent): string {
  return `id: ${event.seq}\nevent: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
}

export class AgentStreamBus {
  constructor(private supabase: SupabaseClient) {}

  registerRun(runId: string, initialSeq = 1): AbortController {
    const existing = activeRuns.get(runId);
    if (existing) {
      existing.closed = false;
      existing.nextSeq = Math.max(existing.nextSeq, initialSeq);
      return existing.abortController;
    }

    const abortController = new AbortController();
    activeRuns.set(runId, {
      events: [],
      subscribers: new Set(),
      abortController,
      closed: false,
      nextSeq: initialSeq,
    });
    return abortController;
  }

  async ensureRunNextSeq(runId: string): Promise<AbortController> {
    const mem = activeRuns.get(runId);
    if (mem) {
      mem.closed = false;
      return mem.abortController;
    }

    const { data } = await this.supabase
      .from("agent_run_events")
      .select("seq")
      .eq("run_id", runId)
      .order("seq", { ascending: false })
      .limit(1)
      .maybeSingle();

    const maxSeq = data && typeof data.seq === "number" ? data.seq : 0;
    return this.registerRun(runId, maxSeq + 1);
  }

  getAbortController(runId: string): AbortController | undefined {
    return activeRuns.get(runId)?.abortController;
  }

  abortRun(runId: string): boolean {
    const entry = activeRuns.get(runId);
    if (!entry) return false;
    entry.abortController.abort();
    return true;
  }

  async emit(
    runId: string,
    storeId: string | null,
    input: TypedStreamEventInput
  ): Promise<TypedStreamEvent> {
    let entry = activeRuns.get(runId);
    if (!entry) {
      this.registerRun(runId, 1);
      entry = activeRuns.get(runId)!;
    }

    const seq = entry.nextSeq++;
    const sanitized = JSON.parse(
      redactSecrets(JSON.stringify(input))
    ) as TypedStreamEventInput;

    const event = {
      ...sanitized,
      seq,
      ts: new Date().toISOString(),
    } as TypedStreamEvent;

    entry.events.push(event);
    if (entry.events.length > MAX_RING_BUFFER_EVENTS) {
      entry.events.shift();
    }

    for (const listener of entry.subscribers) {
      try {
        listener(event);
      } catch {
        // Ignore disconnected subscriber
      }
    }

    // Persist durable event for cross-isolate & page-refresh replay
    await this.supabase
      .from("agent_run_events")
      .insert({
        run_id: runId,
        store_id: storeId,
        seq,
        event_type: event.type,
        payload_json: event as unknown as Record<string, unknown>,
      })
      .then(
        () => {},
        () => {}
      );

    return event;
  }

  markClosed(runId: string): void {
    const entry = activeRuns.get(runId);
    if (!entry) return;
    entry.closed = true;
    // Schedule cleanup after brief reconnect grace window
    const timer = setTimeout(() => {
      const current = activeRuns.get(runId);
      if (current && current.closed && current.subscribers.size === 0) {
        activeRuns.delete(runId);
      }
    }, 60_000);
    if (typeof timer === "object" && timer !== null && "unref" in timer) {
      timer.unref();
    }
  }

  /**
   * Loads missed events since `afterSeq` from in-memory ring buffer or durable Supabase table.
   */
  async loadEventsSince(
    runId: string,
    afterSeq = 0
  ): Promise<TypedStreamEvent[]> {
    const mem = activeRuns.get(runId);
    if (mem && mem.events.length > 0 && mem.events[0].seq <= afterSeq + 1) {
      return mem.events.filter((e) => e.seq > afterSeq);
    }

    const { data } = await this.supabase
      .from("agent_run_events")
      .select("seq, event_type, payload_json")
      .eq("run_id", runId)
      .gt("seq", afterSeq)
      .order("seq", { ascending: true })
      .limit(500);

    return (data || [])
      .map((row: Record<string, unknown>) => row.payload_json as TypedStreamEvent)
      .filter((e): e is TypedStreamEvent => Boolean(e && typeof e.type === "string"));
  }

  /**
   * Creates an SSE ReadableStream that replays missed events since `afterSeq`
   * and streams live events until terminal event or client disconnect.
   */
  createReplayStream(params: {
    runId: string;
    afterSeq?: number;
    signal?: AbortSignal;
  }): ReadableStream<Uint8Array> {
    const encoder = new TextEncoder();
    const afterSeq = params.afterSeq ?? 0;

    return new ReadableStream<Uint8Array>({
      start: async (controller) => {
        let lastSentSeq = afterSeq;
        let closed = false;

        const safeEnqueue = (chunk: string) => {
          if (closed) return;
          try {
            controller.enqueue(encoder.encode(chunk));
          } catch {
            closed = true;
          }
        };

        const safeClose = () => {
          if (closed) return;
          closed = true;
          try {
            controller.close();
          } catch {
            // already closed
          }
        };

        const isTerminal = (ev: TypedStreamEvent) =>
          ev.type === "run.completed" ||
          ev.type === "run.paused" ||
          ev.type === "run.error";

        const missed = await this.loadEventsSince(params.runId, afterSeq);
        for (const ev of missed) {
          if (ev.seq > lastSentSeq) {
            lastSentSeq = ev.seq;
            safeEnqueue(formatSseChunk(ev));
            if (isTerminal(ev)) {
              safeClose();
              return;
            }
          }
        }

        const entry = activeRuns.get(params.runId);
        if (!entry || entry.closed) {
          // Cross-isolate fallback: if run is still RUNNING/QUEUED in DB, poll briefly until terminal or aborted
          const { data: runRow } = await this.supabase
            .from("agent_runs")
            .select("status")
            .eq("id", params.runId)
            .maybeSingle();

          const statusUpper = String(runRow?.status || "").toUpperCase();
          if (statusUpper !== "RUNNING" && statusUpper !== "QUEUED") {
            safeClose();
            return;
          }

          let pollAttempts = 0;
          const pollTimer = setInterval(async () => {
            if (closed || params.signal?.aborted || pollAttempts >= 120) {
              clearInterval(pollTimer);
              safeClose();
              return;
            }
            pollAttempts++;
            const newer = await this.loadEventsSince(params.runId, lastSentSeq);
            for (const ev of newer) {
              if (ev.seq > lastSentSeq) {
                lastSentSeq = ev.seq;
                safeEnqueue(formatSseChunk(ev));
                if (isTerminal(ev)) {
                  clearInterval(pollTimer);
                  safeClose();
                  return;
                }
              }
            }
            const { data: latestRun } = await this.supabase
              .from("agent_runs")
              .select("status")
              .eq("id", params.runId)
              .maybeSingle();
            const latestStatus = String(latestRun?.status || "").toUpperCase();
            if (latestStatus && latestStatus !== "RUNNING" && latestStatus !== "QUEUED") {
              clearInterval(pollTimer);
              safeClose();
            }
          }, 500);

          params.signal?.addEventListener("abort", () => {
            clearInterval(pollTimer);
            safeClose();
          });
          return;
        }

        const listener = (ev: TypedStreamEvent) => {
          if (ev.seq <= lastSentSeq) return;
          lastSentSeq = ev.seq;
          safeEnqueue(formatSseChunk(ev));
          if (isTerminal(ev)) {
            entry.subscribers.delete(listener);
            safeClose();
          }
        };

        entry.subscribers.add(listener);

        params.signal?.addEventListener("abort", () => {
          entry.subscribers.delete(listener);
          safeClose();
        });
      },
    });
  }
}
