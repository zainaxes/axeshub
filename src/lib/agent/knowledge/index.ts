import { z } from "zod";
import type { AgentToolDefinition } from "../types";
import { KNOWLEDGE_DOMAINS_CATALOG, type KnowledgeDomainCode } from "./domains";
import { COMMERCE_ONTOLOGY, type CommerceBusinessModelId } from "./ontology";
import { CommerceKnowledgeEngine } from "./retrieval";

export * from "./ontology";
export * from "./domains";
export * from "./retrieval";
export * from "./profile-detector";

const DOMAIN_CODES = Object.keys(KNOWLEDGE_DOMAINS_CATALOG) as [
  KnowledgeDomainCode,
  ...KnowledgeDomainCode[],
];
const MODEL_IDS = Object.keys(COMMERCE_ONTOLOGY) as [
  CommerceBusinessModelId,
  ...CommerceBusinessModelId[],
];

/**
 * Exposes `knowledge_lookup` as a core low-risk read-only tool so the agent can query
 * the 21-model Commerce Ontology and 23-domain knowledge corpus dynamically without bloating static prompts.
 */
export function createKnowledgeLookupTool(
  engine: CommerceKnowledgeEngine = new CommerceKnowledgeEngine()
): AgentToolDefinition<any> {
  const inputSchema = z.object({
    query: z
      .string()
      .min(2)
      .describe("Ecommerce domain topic or operational question (e.g. 'DDP customs EU VAT', 'B2B net terms', 'POS cash reconciliation')"),
    domainCode: z.enum(DOMAIN_CODES).optional().describe("Optional domain filter A-W"),
    businessModel: z.enum(MODEL_IDS).optional().describe("Optional specific commerce business model ID"),
  });

  const def: AgentToolDefinition<typeof inputSchema> = {
    name: "knowledge.lookup",
    fnName: "knowledge_lookup",
    namespace: "core",
    description:
      "Retrieve verified commerce domain knowledge, business-model SOPs, and jurisdiction-specific rules with source provenance.",
    inputSchema,
    requiredPermissions: [],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 3000,
    auditPolicy: "none",
    keywords: ["knowledge", "ontology", "sop", "tax", "compliance", "b2b", "pos", "seo", "returns"],
    handler: async (args, ctx) => {
      const storeProfile = (ctx.workingMemory?.storeProfile as any) || {
        storeId: ctx.actor.storeId,
        storeName: ctx.actor.storeName,
        storeSlug: ctx.actor.storeSlug,
        businessModels: ["b2c_ecommerce"],
        enabledFeatures: [],
        primaryCurrency: "PKR",
        jurisdictions: [],
        updatedAt: new Date().toISOString(),
      };

      const res = engine.retrieve({
        query: args.query,
        domainCodes: args.domainCode ? [args.domainCode] : undefined,
        businessModels: args.businessModel ? [args.businessModel] : undefined,
        storeProfile,
        topK: 3,
      });

      return {
        success: true,
        message: `Retrieved ${res.documents.length} verified knowledge docs and ${res.matchedModels.length} matching commerce models.`,
        data: res,
      };
    },
  };

  return def;
}
