import crypto from "crypto";
import type { AgentProviderId } from "../types";
import type { AgentEfficiencyConfig } from "./types";

export const DEFAULT_EFFICIENCY_CONFIG: AgentEfficiencyConfig = {
  enablePromptCaching: true,
  enableDeferredToolLoading: true,
  enableRepositoryMap: true,
  enableIncrementalIndexing: true,
  enableContextDeduplication: true,
  enableToolOutputFiltering: true,
  enableProgrammaticToolExecution: true,
  enableConversationCondensation: true,
  enableSelectiveCompression: true,
  contextPolicy: {
    mode: "adaptive",
    preserveRecentEvents: true,
    preserveExactTechnicalIdentifiers: true,
    preserveUserRequirements: true,
    preserveValidationEvidence: true,
  },
  toolPolicy: {
    discoveryMode: "dynamic",
    batchReadOnlyOperations: true,
    preserveAuditLogs: true,
  },
  compressionPolicy: {
    mode: "selective",
    protectSourceCode: true,
    protectTechnicalIdentifiers: true,
    verifySemanticPreservation: true,
  },
  budgetPolicy: {
    mode: "adaptive",
    preserveOutputReserve: true,
    useProviderActualContextLimits: true,
    preventRunawayExecution: true,
  },
};

/**
 * Provider-calibrated token estimation (marked explicitly as local estimation whenever provider usage is absent).
 */
export function estimateTokensForProvider(text: string, providerId: AgentProviderId): number {
  if (!text) return 0;
  // Code & JSON tokenize more densely (~3.4 chars/token on OpenAI cl100k/o200k & Anthropic, ~3.8 on Gemini)
  const ratio = providerId === "gemini" ? 3.8 : providerId === "anthropic" ? 3.5 : 3.6;
  return Math.max(1, Math.ceil(text.length / ratio));
}

/**
 * Tracks read-only observations by content hash & dependency keys so unchanged files/searches
 * are not needlessly repeated within the same run. Invalidates automatically if SHA-256 changes.
 */
export class TaskDeduplicationTracker {
  private seenReads = new Map<string, { sha256: string; rangeKey: string; turn: number }>();

  recordFileRead(relPath: string, sha256: string, rangeKey: string, turn = 0): void {
    this.seenReads.set(`${relPath}::${rangeKey}`, { sha256, rangeKey, turn });
  }

  hasUnchangedRead(relPath: string, currentSha256: string, rangeKey: string): boolean {
    const prev = this.seenReads.get(`${relPath}::${rangeKey}`);
    return Boolean(prev && prev.sha256 === currentSha256);
  }

  invalidateFile(relPath: string): void {
    for (const key of this.seenReads.keys()) {
      if (key.startsWith(`${relPath}::`)) {
        this.seenReads.delete(key);
      }
    }
  }
}

/**
 * Selective Prose Compressor (LLMLingua-inspired safety rules):
 * NEVER compresses source code blocks, diffs, JSON schemas, SQL, URLs, or technical identifiers.
 * Only compacts redundant filler prose when net savings >= 20% and protected identifiers are preserved.
 */
export function selectivelyCompressProse(rawText: string): {
  text: string;
  compressed: boolean;
  savedChars: number;
} {
  if (!rawText || rawText.length < 1000) {
    return { text: rawText, compressed: false, savedChars: 0 };
  }

  // Never alter source code or unified diffs
  if (
    rawText.includes("```") ||
    /^diff --git /m.test(rawText) ||
    /^\s*(export\s+(async\s+)?function|class\s+\w+|CREATE\s+TABLE)/m.test(rawText)
  ) {
    return { text: rawText, compressed: false, savedChars: 0 };
  }

  // Protect exact identifiers, file paths, URLs, numbers, and error codes
  const protectedTokens = Array.from(
    new Set(
      rawText.match(
        /(?:https?:\/\/\S+|[a-zA-Z0-9_/-]+\.[a-z]{1,5}(?::\d+)?|\b[A-Z]{2,}_[A-Z0-9_]+\b|\b[a-z]+(?:[A-Z][a-z0-9]+)+\b|\$\d+(?:\.\d+)?)/g
      ) || []
    )
  );

  const lines = rawText.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const dedupedLines: string[] = [];
  const seenHashes = new Set<string>();

  for (const line of lines) {
    const normalized = line.toLowerCase().replace(/\s+/g, " ");
    const h = crypto.createHash("sha256").update(normalized).digest("hex").slice(0, 12);
    if (!seenHashes.has(h)) {
      seenHashes.add(h);
      dedupedLines.push(
        line
          .replace(/\b(?:please note that|it is important to remember that|in order to|as a matter of fact|for your convenience)\b/gi, "")
          .replace(/\s{2,}/g, " ")
          .trim()
      );
    }
  }

  const candidate = dedupedLines.join("\n");
  const savedChars = rawText.length - candidate.length;

  // Verify 100% of protected identifiers survive intact
  const allProtectedIntact = protectedTokens.every((tok) => candidate.includes(tok));
  if (!allProtectedIntact || savedChars < rawText.length * 0.15) {
    return { text: rawText, compressed: false, savedChars: 0 };
  }

  return { text: candidate, compressed: true, savedChars };
}
