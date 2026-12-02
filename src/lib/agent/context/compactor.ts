import type { ModelMessage } from "ai";

export interface ConversationTurnRecord {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  toolSummary?: string | null;
  rawToolPayload?: unknown;
  clearedSummary?: string | null;
  entityIds?: string[];
  createdAt?: string;
}

export interface CompactionPolicy {
  recentTurnsKeepFull: number;
  maxTokenBudget: number;
  compactionTriggerRatio: number;
}

export const DEFAULT_COMPACTION_POLICY: CompactionPolicy = {
  recentTurnsKeepFull: 3,
  maxTokenBudget: 24_000,
  compactionTriggerRatio: 0.6,
};

export function estimateTokenCount(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}

/**
 * Tool-Result Clearing:
 * For turns older than the most recent `recentTurnsKeepFull` turns,
 * strips bulky raw tool JSON payloads and replaces them with a concise 1-line summary pointer.
 */
export function clearStaleToolResults(
  turns: ConversationTurnRecord[],
  recentTurnsKeepFull = DEFAULT_COMPACTION_POLICY.recentTurnsKeepFull
): ConversationTurnRecord[] {
  const cutoffIndex = Math.max(0, turns.length - recentTurnsKeepFull * 2);
  return turns.map((turn, idx) => {
    if (idx >= cutoffIndex) {
      return turn;
    }
    if (!turn.rawToolPayload && !turn.toolSummary) {
      return turn;
    }

    const summaryLine =
      turn.clearedSummary ||
      turn.toolSummary ||
      `[Cleared tool payload from turn ${idx + 1}]`;

    return {
      ...turn,
      rawToolPayload: undefined,
      clearedSummary: summaryLine.startsWith("[Cleared")
        ? summaryLine
        : `[Cleared: ${summaryLine.slice(0, 160)}]`,
    };
  });
}

export interface CompactionResult {
  compactedMessages: ModelMessage[];
  sessionStateBlock: string | null;
  didCompact: boolean;
  estimatedTokensBefore: number;
  estimatedTokensAfter: number;
}

function buildDeterministicSessionState(staleTurns: ConversationTurnRecord[]): string {
  const userGoals: string[] = [];
  const toolOutcomes: string[] = [];
  const entityIds = new Set<string>();

  const uuidRegex =
    /[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/gi;

  for (const t of staleTurns) {
    const matches = t.content.match(uuidRegex) || [];
    for (const m of matches) entityIds.add(m);
    if (t.entityIds) {
      for (const id of t.entityIds) entityIds.add(id);
    }

    if (t.role === "user" && t.content.trim()) {
      userGoals.push(t.content.trim().slice(0, 140));
    } else if (t.clearedSummary || t.toolSummary) {
      toolOutcomes.push((t.clearedSummary || t.toolSummary || "").slice(0, 140));
    }
  }

  return [
    `turns_compacted: ${staleTurns.length}`,
    `recent_goals: ${userGoals.slice(-4).join(" | ") || "none"}`,
    `completed_actions: ${toolOutcomes.slice(-6).join(" | ") || "none"}`,
    `referenced_uuids: ${Array.from(entityIds).slice(0, 12).join(", ") || "none"}`,
  ].join("\n");
}

/**
 * Applies tool-result clearing + rolling session-state compaction whenever
 * total estimated context tokens exceed `compactionTriggerRatio * maxTokenBudget` (60% of 24k = 14.4k).
 */
export function compactConversationHistory(
  turns: ConversationTurnRecord[],
  policy: Partial<CompactionPolicy> = {}
): CompactionResult {
  const cfg = { ...DEFAULT_COMPACTION_POLICY, ...policy };
  const rawChars = turns.reduce(
    (sum, t) =>
      sum +
      t.content.length +
      (t.rawToolPayload ? JSON.stringify(t.rawToolPayload).length : 0),
    0
  );
  const estimatedTokensBefore = Math.ceil(rawChars / 4);

  const clearedTurns = clearStaleToolResults(turns, cfg.recentTurnsKeepFull);
  const clearedChars = clearedTurns.reduce(
    (sum, t) =>
      sum +
      t.content.length +
      (t.clearedSummary ? t.clearedSummary.length : 0) +
      (t.rawToolPayload ? JSON.stringify(t.rawToolPayload).length : 0),
    0
  );
  const tokensAfterClear = Math.ceil(clearedChars / 4);

  const triggerTokens = Math.floor(cfg.maxTokenBudget * cfg.compactionTriggerRatio);
  let activeTurns = clearedTurns;
  let sessionStateBlock: string | null = null;
  let didCompact = false;

  if (tokensAfterClear > triggerTokens && clearedTurns.length > cfg.recentTurnsKeepFull * 2) {
    const keepCount = cfg.recentTurnsKeepFull * 2;
    const stale = clearedTurns.slice(0, clearedTurns.length - keepCount);
    activeTurns = clearedTurns.slice(clearedTurns.length - keepCount);
    sessionStateBlock = buildDeterministicSessionState(stale);
    didCompact = true;
  }

  const compactedMessages: ModelMessage[] = activeTurns.map((t) => {
    const parts: string[] = [t.content];
    if (t.clearedSummary) {
      parts.push(t.clearedSummary);
    } else if (t.rawToolPayload) {
      const serialized = JSON.stringify(t.rawToolPayload);
      parts.push(
        serialized.length > 2000 ? `${serialized.slice(0, 2000)}...[truncated]` : serialized
      );
    }
    return {
      role: t.role === "system" ? "assistant" : t.role,
      content: parts.filter(Boolean).join("\n"),
    };
  });

  const estimatedTokensAfter = compactedMessages.reduce(
    (sum, m) => sum + estimateTokenCount(String(m.content || "")),
    sessionStateBlock ? estimateTokenCount(sessionStateBlock) : 0
  );

  return {
    compactedMessages,
    sessionStateBlock,
    didCompact,
    estimatedTokensBefore,
    estimatedTokensAfter,
  };
}
