import { z } from "zod";
import type { AgentToolDefinition, AgentToolExecutionContext } from "../types";
import type { RetrievedWebPage } from "./types";
import {
  executeWebSearch,
  retrieveAndExtractWebPage,
  synthesizeAndCompareSources,
  type FetchLike,
} from "./web-client";

function getRunUrlCache(ctx: AgentToolExecutionContext): Map<string, RetrievedWebPage> {
  if (!ctx.workingMemory) ctx.workingMemory = {};
  if (!(ctx.workingMemory.__researchUrlCache instanceof Map)) {
    ctx.workingMemory.__researchUrlCache = new Map<string, RetrievedWebPage>();
  }
  return ctx.workingMemory.__researchUrlCache as Map<string, RetrievedWebPage>;
}

export function createResearchTools(fetchImpl?: FetchLike): AgentToolDefinition<any>[] {
  const webSearchSchema = z.object({
    query: z.string().min(2).max(240),
    maxResults: z.number().int().min(1).max(10).optional(),
  });
  const webSearchTool: AgentToolDefinition<typeof webSearchSchema> = {
    name: "research.web_search",
    fnName: "web_search",
    namespace: "research.web",
    description:
      "Search the public web for external market trends, competitors, documentation, or policies. Scrubs private data and returns real URLs for follow-up inspection via web_fetch_page (never treat snippets as complete proof).",
    inputSchema: webSearchSchema,
    requiredPermissions: [],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 12_000,
    auditPolicy: "none",
    keywords: ["web search", "research", "competitor", "market", "documentation", "lookup"],
    handler: async (args, ctx) => {
      try {
        const res = await executeWebSearch({
          query: args.query,
          maxResults: args.maxResults,
          fetchImpl,
          signal: ctx.signal,
        });
        return {
          success: true,
          message: `Web search returned ${res.results.length} real source link(s) for "${res.sanitizedQuery}".${res.warnings.length ? ` Warnings: ${res.warnings.join(" ")}` : ""}`,
          data: res,
        };
      } catch (err) {
        return {
          success: false,
          errorCode: "EXTERNAL_ERROR",
          message: `Web search failed: ${err instanceof Error ? err.message : String(err)}`,
        };
      }
    },
  };

  const fetchPageSchema = z.object({
    url: z.string().url(),
    focusQuery: z.string().max(160).optional(),
    maxChars: z.number().int().min(500).max(15000).optional(),
    forceRefresh: z.boolean().optional(),
  });
  const fetchPageTool: AgentToolDefinition<typeof fetchPageSchema> = {
    name: "research.web_fetch_page",
    fnName: "web_fetch_page",
    namespace: "research.web",
    description:
      "Retrieve an external HTTPS webpage via SSRF-guarded fetch, extract clean readable passages + publication dates, quarantine untrusted HTML/prompt-injection signals, and deduplicate repeated reads per run.",
    inputSchema: fetchPageSchema,
    requiredPermissions: [],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 15_000,
    auditPolicy: "none",
    keywords: ["fetch url", "read website", "extract page", "competitor page", "docs", "article"],
    handler: async (args, ctx) => {
      try {
        const page = await retrieveAndExtractWebPage({
          url: args.url,
          focusQuery: args.focusQuery,
          maxChars: args.maxChars,
          fetchImpl,
          signal: ctx.signal,
          runCache: getRunUrlCache(ctx),
          forceRefresh: args.forceRefresh,
        });

        return {
          success: true,
          message: `Retrieved "${page.title}" (${page.publisher}, freshness=${page.freshnessStatus}${page.fromRunCache ? ", cached" : ""}${page.injectionSignalsDetected.length ? `, quarantined ${page.injectionSignalsDetected.length} prompt-injection signal(s)` : ""}).`,
          data: page,
        };
      } catch (err) {
        return {
          success: false,
          errorCode:
            err instanceof Error && /blocked|private|loopback|https|protocol|metadata/i.test(err.message)
              ? "PERMISSION_DENIED"
              : "EXTERNAL_ERROR",
          message: `Web fetch failed for ${args.url}: ${err instanceof Error ? err.message : String(err)}`,
        };
      }
    },
  };

  const compareSourcesSchema = z.object({
    topic: z.string().min(2).max(200),
    urls: z.array(z.string().url()).min(1).max(6),
    focusQuery: z.string().max(160).optional(),
  });
  const compareSourcesTool: AgentToolDefinition<typeof compareSourcesSchema> = {
    name: "research.web_compare_sources",
    fnName: "web_compare_sources",
    namespace: "research.web",
    description:
      "Retrieve multiple external URLs in parallel, compare claims, detect conflicting figures or outdated pages, and separate verified facts, findings, estimates, assumptions, and recommendations.",
    inputSchema: compareSourcesSchema,
    requiredPermissions: [],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 25_000,
    auditPolicy: "none",
    keywords: ["compare sources", "verify", "synthesis", "research report", "conflicts", "fact check"],
    handler: async (args, ctx) => {
      const cache = getRunUrlCache(ctx);
      const uniqueUrls = Array.from(new Set(args.urls));
      const settled = await Promise.allSettled(
        uniqueUrls.map((url) =>
          retrieveAndExtractWebPage({
            url,
            focusQuery: args.focusQuery || args.topic,
            maxChars: 4500,
            fetchImpl,
            signal: ctx.signal,
            runCache: cache,
          })
        )
      );

      const pages: RetrievedWebPage[] = [];
      const unavailableSources: Array<{ url: string; reason: string }> = [];

      settled.forEach((res, idx) => {
        if (res.status === "fulfilled") {
          pages.push(res.value);
        } else {
          unavailableSources.push({
            url: uniqueUrls[idx],
            reason: res.reason instanceof Error ? res.reason.message : String(res.reason),
          });
        }
      });

      if (pages.length === 0) {
        return {
          success: false,
          errorCode: "EXTERNAL_ERROR",
          message: `All ${uniqueUrls.length} requested sources were unavailable.`,
          data: { unavailableSources },
        };
      }

      const report = synthesizeAndCompareSources({
        topic: args.topic,
        pages,
        unavailableSources,
      });

      return {
        success: true,
        message: `Synthesized ${pages.length}/${uniqueUrls.length} source(s) on "${args.topic}": ${report.conflicts.length} conflict(s), ${report.outdatedWarnings.length} freshness/security warning(s).`,
        data: report,
      };
    },
  };

  return [webSearchTool, fetchPageTool, compareSourcesTool];
}
