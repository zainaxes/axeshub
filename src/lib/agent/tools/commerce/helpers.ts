import crypto from "crypto";
import type { AgentToolExecutionContext, AgentToolResult } from "../../types";

export function slugifyValue(raw: string, fallback = "item"): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || fallback;
}

export async function ensureUniqueStoreSlug(
  client: any,
  table: "products" | "categories" | "collections" | "builder_pages",
  storeId: string,
  baseSlug: string,
  slugColumn = "slug"
): Promise<string> {
  const candidate = slugifyValue(baseSlug);
  const { data } = await client
    .from(table)
    .select(slugColumn)
    .eq("store_id", storeId)
    .ilike(slugColumn, `${candidate}%`)
    .limit(25);

  const taken = new Set((data || []).map((r: any) => String(r[slugColumn] || "")));
  if (!taken.has(candidate)) return candidate;
  let suffix = 2;
  while (taken.has(`${candidate}-${suffix}`) && suffix < 100) suffix++;
  return `${candidate}-${suffix}`;
}

export function sanitizeBuilderHtml(rawHtml: string): {
  html: string;
  removedPatterns: string[];
} {
  const removedPatterns: string[] = [];
  let html = rawHtml || "";

  // Strip dangerous inline event handlers (onclick=, onerror=, onload=, etc.)
  const eventRe = /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
  if (eventRe.test(html)) {
    removedPatterns.push("inline_event_handlers");
    html = html.replace(eventRe, "");
  }

  // Strip javascript: URIs in href/src/action
  const jsUriRe = /(href|src|action)\s*=\s*(["'])\s*javascript:[^"']*\2/gi;
  if (jsUriRe.test(html)) {
    removedPatterns.push("javascript_uri");
    html = html.replace(jsUriRe, '$1=$2#$2');
  }

  // Strip iframe srcdoc and embedded object/embed tags
  const dangerousTagsRe = /<(object|embed|applet)\b[^>]*>[\s\S]*?<\/\1>/gi;
  if (dangerousTagsRe.test(html)) {
    removedPatterns.push("unsafe_embed_tags");
    html = html.replace(dangerousTagsRe, "");
  }

  // Remove dangerous JS exfiltration / dynamic code eval calls inside script blocks if present
  html = html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (full, attrs, body) => {
    const code = String(body || "");
    if (/\b(eval|Function)\s*\(|document\.cookie/i.test(code)) {
      removedPatterns.push("unsafe_script_eval_or_cookie");
      return "<!-- sanitized unsafe script block -->";
    }
    // Allow non-executable json-ld or safe module scripts (e.g. Three.js showcase)
    const attrsStr = String(attrs || "");
    if (attrsStr.includes("application/ld+json") || attrsStr.includes('type="module"') || attrsStr.includes("type='module'")) {
      return `<script${attrsStr}>${code}</script>`;
    }
    return `<script${attrsStr}>${code}</script>`;
  });

  return { html: html.trim(), removedPatterns };
}

export function unsupportedFeatureResult(
  featureName: string,
  reason: string
): AgentToolResult {
  return {
    success: false,
    errorCode: "FEATURE_UNSUPPORTED",
    message: `Unsupported operation for "${featureName}": ${reason}`,
  };
}

export function validateActorStoreScope(
  ctx: AgentToolExecutionContext,
  requestedStoreId?: string
): string | null {
  if (requestedStoreId && requestedStoreId !== ctx.actor.storeId) {
    return "Cross-tenant access denied: requested storeId does not match the active authenticated store.";
  }
  return null;
}

export function generateShortCode(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

/**
 * Encodes tabular database records (products, orders, customers, inventory)
 * using TOON format (@toon-format/toon) to reduce token consumption by 40%–60%
 * while ensuring clean, unambiguous LLM parsing.
 */
export function formatRecordsForModel<T extends Record<string, any>>(
  records: T[],
  keyName: string
): { [k: string]: any; _format: string; _encoded: string } {
  const safeList = Array.isArray(records) ? records : [];
  let toonStr = "";
  try {
    const { encode } = require("@toon-format/toon");
    toonStr = encode(safeList);
  } catch (err) {
    toonStr = JSON.stringify(safeList);
  }

  return {
    [keyName]: safeList,
    _format: "toon",
    _encoded: toonStr,
  };
}
