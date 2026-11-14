import type { CanonicalMessage, CanonicalMessagePart } from "../types";

export interface CondenseOptions {
  maxInputTokens: number;
  preserveRecentMessages?: number;
  preserveToolResultTurns?: number;
}

export interface CondenseResult {
  messages: CanonicalMessage[];
  didCondense: boolean;
  estimatedTokensBefore: number;
  estimatedTokensAfter: number;
  compactedMessagesCount: number;
}

/**
 * Deterministic token estimator calibrated for mixed prose + JSON tool schemas (~3.6 chars/token).
 */
export function estimateTextTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / 3.6);
}

export function estimatePartTokens(part: CanonicalMessagePart): number {
  if (part.type === "image") {
    return 1024; // Conservative image budget
  }
  if (part.type === "tool_call") {
    return estimateTextTokens(
      `${part.toolName || ""}:${JSON.stringify(part.toolArgs || {})}`
    ) + 12;
  }
  if (part.type === "tool_result") {
    return estimateTextTokens(
      `${part.toolName || ""}:${part.toolResult?.message || ""}:${JSON.stringify(part.toolResult?.data ?? "")}`
    ) + 12;
  }
  return estimateTextTokens(part.text || "") + 6;
}

export function estimateMessagesTokens(messages: CanonicalMessage[]): number {
  let total = 0;
  for (const m of messages) {
    total += 8; // role overhead
    for (const p of m.parts) {
      total += estimatePartTokens(p);
    }
  }
  return total;
}

function summarizeToolResultPart(part: CanonicalMessagePart): CanonicalMessagePart {
  if (part.type !== "tool_result" || !part.toolResult) return part;
  const status = part.toolResult.success ? "OK" : "ERR";
  const compactMsg = (part.toolResult.message || "").slice(0, 180).replace(/\s+/g, " ");
  let dataKeys = "";
  if (part.toolResult.data && typeof part.toolResult.data === "object") {
    if (Array.isArray(part.toolResult.data)) {
      dataKeys = ` [items=${part.toolResult.data.length}]`;
    } else {
      const keys = Object.keys(part.toolResult.data as Record<string, unknown>).slice(0, 6);
      if (keys.length > 0) dataKeys = ` [keys=${keys.join(",")}]`;
    }
  }

  return {
    ...part,
    toolResult: {
      success: part.toolResult.success,
      message: `[digest:${status}] ${compactMsg}${dataKeys}`,
      errorCode: part.toolResult.errorCode,
      // Drop bulky data payload on stale compacted turns
      data: undefined,
    },
  };
}

/**
 * OpenHands-inspired Context Condenser:
 * Phase A (0 LLM calls): Replaces stale tool outputs older than `preserveToolResultTurns`
 * with compact structured digests preserving status, error codes, and entity summaries.
 * Phase B (if still over budget): Folds oldest middle turns into a single structured digest
 * while NEVER dropping the first user objective or the most recent `preserveRecentMessages`.
 */
export function condenseConversationMessages(
  messages: CanonicalMessage[],
  options: CondenseOptions
): CondenseResult {
  const preserveRecent = Math.max(4, options.preserveRecentMessages ?? 6);
  const preserveToolTurns = Math.max(2, options.preserveToolResultTurns ?? 4);
  const tokensBefore = estimateMessagesTokens(messages);

  if (tokensBefore <= options.maxInputTokens || messages.length <= preserveRecent) {
    return {
      messages,
      didCondense: false,
      estimatedTokensBefore: tokensBefore,
      estimatedTokensAfter: tokensBefore,
      compactedMessagesCount: 0,
    };
  }

  // Phase A: Compact superseded tool outputs & large attachments outside the recent window
  const cutoffForTools = Math.max(0, messages.length - preserveToolTurns);
  let compactedCount = 0;

  let working = messages.map((msg, idx) => {
    if (idx >= cutoffForTools) return msg;
    let changed = false;
    const nextParts = msg.parts.map((part) => {
      if (part.type === "tool_result" && part.toolResult?.data !== undefined) {
        changed = true;
        return summarizeToolResultPart(part);
      }
      if (part.type === "thinking" && (part.text || "").length > 200) {
        changed = true;
        return { ...part, text: "[compacted reasoning]" };
      }
      if (part.type === "image" && idx > 0) {
        changed = true;
        return {
          type: "text" as const,
          text: "[earlier image attachment omitted after inspection]",
        };
      }
      return part;
    });

    if (changed) {
      compactedCount++;
      return { ...msg, parts: nextParts, isCompactedDigest: true };
    }
    return msg;
  });

  let tokensAfter = estimateMessagesTokens(working);
  if (tokensAfter <= options.maxInputTokens) {
    return {
      messages: working,
      didCondense: compactedCount > 0,
      estimatedTokensBefore: tokensBefore,
      estimatedTokensAfter: tokensAfter,
      compactedMessagesCount: compactedCount,
    };
  }

  // Phase B: Fold oldest middle messages (keep message[0] initial user request + last `preserveRecent`)
  if (working.length > preserveRecent + 1) {
    const firstMsg = working[0];
    const recentSlice = working.slice(-preserveRecent);
    const middleSlice = working.slice(1, working.length - preserveRecent);

    const facts: string[] = [];
    for (const m of middleSlice) {
      for (const p of m.parts) {
        if (p.type === "tool_result" && p.toolResult) {
          const tag = p.toolResult.success ? "OK" : "ERR";
          facts.push(`- Tool ${p.toolName || "action"} (${tag}): ${p.toolResult.message.slice(0, 140)}`);
        } else if (p.type === "text" && p.text?.trim()) {
          facts.push(`- ${m.role}: ${p.text.trim().slice(0, 140).replace(/\s+/g, " ")}`);
        }
      }
    }

    const digestText = [
      `[CONTEXT CONDENSER SUMMARY — ${middleSlice.length} earlier turns condensed]`,
      ...facts.slice(-18),
    ].join("\n");

    const digestMessage: CanonicalMessage = {
      id: `condense_${Date.now()}`,
      role: "user",
      parts: [{ type: "text", text: digestText }],
      createdAt: new Date().toISOString(),
      isCompactedDigest: true,
    };

    working = [firstMsg, digestMessage, ...recentSlice];
    compactedCount += middleSlice.length;
    tokensAfter = estimateMessagesTokens(working);
  }

  return {
    messages: working,
    didCondense: compactedCount > 0,
    estimatedTokensBefore: tokensBefore,
    estimatedTokensAfter: tokensAfter,
    compactedMessagesCount: compactedCount,
  };
}
