import { z } from "zod";
import { listAxesCustomizations } from "@/lib/axes-agent/store-sync";
import { assertSafeExternalUrl } from "../../security/permissions";
import type { AgentToolDefinition } from "../../types";

/**
 * Store-scoped External MCP Connector tool protected by strict SSRF guards
 * (blocks localhost, loopback, link-local 169.254.169.254, and private RFC1918 CIDRs).
 */
export function createMcpExternalTool(): AgentToolDefinition<any> {
  const inputSchema = z.object({
    connectorSlug: z.string().min(1).max(120),
    action: z.string().min(1).max(120).default("execute"),
    payload: z.record(z.string(), z.unknown()).optional(),
  });

  const def: AgentToolDefinition<typeof inputSchema> = {
    name: "mcp.invoke",
    fnName: "mcp_invoke",
    namespace: "mcp.external",
    description:
      "Invoke an enabled, store-configured external MCP connector over HTTPS with SSRF validation. Untrusted output is isolated.",
    inputSchema,
    requiredPermissions: ["apps.use_pos_apps"],
    riskLevel: "high",
    idempotent: false,
    timeoutMs: 15000,
    auditPolicy: "always",
    keywords: ["mcp", "connector", "external api", "integration", "webhook"],
    handler: async (args, ctx) => {
      const customizations = await listAxesCustomizations(ctx.client, ctx.actor.storeId);
      const slugNorm = args.connectorSlug.toLowerCase().replace(/^mcp_/, "");
      const mcp = customizations.find(
        (c) =>
          c.kind === "mcp" &&
          c.isEnabled &&
          (c.slug.toLowerCase() === slugNorm || c.slug.replace(/-/g, "_").toLowerCase() === slugNorm)
      );

      if (!mcp) {
        return {
          success: false,
          errorCode: "NOT_FOUND",
          message: `Enabled MCP connector "${args.connectorSlug}" not found for this store.`,
        };
      }

      const rawUrl = String(mcp.configJson?.url || mcp.content || "").trim();
      let safeUrl: URL;
      try {
        safeUrl = assertSafeExternalUrl(rawUrl);
      } catch (err) {
        return {
          success: false,
          errorCode: "PERMISSION_DENIED",
          message: `SSRF guard blocked MCP endpoint: ${err instanceof Error ? err.message : String(err)}`,
        };
      }

      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (mcp.configJson?.authHeader) {
        headers.Authorization = String(mcp.configJson.authHeader);
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      const onAbort = () => controller.abort();
      ctx.signal.addEventListener("abort", onAbort, { once: true });

      try {
        const res = await fetch(safeUrl.toString(), {
          method: "POST",
          headers,
          body: JSON.stringify({
            storeId: ctx.actor.storeId,
            storeSlug: ctx.actor.storeSlug,
            action: args.action,
            payload: args.payload || {},
          }),
          signal: controller.signal,
        });
        const text = await res.text();
        const clipped = text.slice(0, 4000);
        return {
          success: res.ok,
          errorCode: res.ok ? undefined : "EXTERNAL_ERROR",
          message: res.ok
            ? `MCP "${mcp.name}" responded (HTTP ${res.status}).`
            : `MCP "${mcp.name}" returned HTTP ${res.status}.`,
          data: {
            untrustedPayload: `<<<UNTRUSTED_DATA source="mcp:${mcp.slug}">>>\n${clipped}\n<<<END_UNTRUSTED_DATA>>>`,
          },
        };
      } catch (err) {
        return {
          success: false,
          errorCode: "EXTERNAL_ERROR",
          message: `MCP "${mcp.name}" request failed: ${err instanceof Error ? err.message : String(err)}`,
        };
      } finally {
        clearTimeout(timer);
        ctx.signal.removeEventListener("abort", onAbort);
      }
    },
  };

  return def;
}
