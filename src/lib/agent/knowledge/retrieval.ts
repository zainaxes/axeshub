import type { StoreBusinessProfile } from "../types";
import { KNOWLEDGE_DOCUMENTS, KNOWLEDGE_DOMAINS_CATALOG, type KnowledgeDocument, type KnowledgeDomainCode } from "./domains";
import { COMMERCE_ONTOLOGY, type CommerceBusinessModelDefinition, type CommerceBusinessModelId } from "./ontology";

export interface KnowledgeQueryOptions {
  query: string;
  storeProfile?: StoreBusinessProfile | null;
  domainCodes?: KnowledgeDomainCode[];
  businessModels?: CommerceBusinessModelId[];
  topK?: number;
}

export interface RetrievedKnowledgeItem {
  id: string;
  domainCode: KnowledgeDomainCode;
  domainName: string;
  title: string;
  version: string;
  origin: string;
  originUrl?: string;
  updatedAt: string;
  reliability: string;
  relevanceScore: number;
  verifiedFacts: string[];
  jurisdictionRequirements: string[];
  recommendations: string[];
}

export interface VerifiedExecutionExample {
  id: string;
  storeId: string;
  domainCode: KnowledgeDomainCode;
  goal: string;
  verifiedSteps: string[];
  outcomeSummary: string;
  recordedAt: string;
}

export interface KnowledgeRetrievalResponse {
  query: string;
  storeId?: string;
  matchedModels: CommerceBusinessModelDefinition[];
  documents: RetrievedKnowledgeItem[];
  verifiedExamples: VerifiedExecutionExample[];
  distinctions: {
    assumptions: string[];
    storeContextApplied: boolean;
  };
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s_-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

/**
 * Hybrid Commerce Knowledge Retrieval Engine combining:
 * 1. Structured 21-model Commerce Ontology lookup
 * 2. Scored multi-signal retrieval over versioned Domains A-W documents
 * 3. Strictly storeId-isolated verified execution examples
 * Distinguishes verified facts, jurisdiction requirements, recommendations, and assumptions.
 */
export class CommerceKnowledgeEngine {
  private examplesByStore = new Map<string, VerifiedExecutionExample[]>();

  registerVerifiedExample(example: VerifiedExecutionExample): void {
    const list = this.examplesByStore.get(example.storeId) || [];
    list.unshift(example);
    this.examplesByStore.set(example.storeId, list.slice(0, 50));
  }

  listVerifiedExamples(storeId: string, domainCode?: KnowledgeDomainCode): VerifiedExecutionExample[] {
    // Strict tenant isolation: only return examples matching requested storeId
    const list = this.examplesByStore.get(storeId) || [];
    if (!domainCode) return [...list];
    return list.filter((e) => e.domainCode === domainCode);
  }

  retrieve(options: KnowledgeQueryOptions): KnowledgeRetrievalResponse {
    const topK = Math.max(1, Math.min(8, options.topK ?? 4));
    const tokens = tokenize(options.query);
    const activeModels = new Set<CommerceBusinessModelId>([
      ...(options.businessModels || []),
      ...((options.storeProfile?.businessModels || []) as CommerceBusinessModelId[]).filter(
        (m) => m in COMMERCE_ONTOLOGY
      ),
    ]);

    // 1. Identify directly relevant business models from query + active store profile
    const matchedModels: CommerceBusinessModelDefinition[] = [];
    for (const model of Object.values(COMMERCE_ONTOLOGY)) {
      const nameTokens = tokenize(`${model.id.replace(/_/g, " ")} ${model.name}`);
      const queryHits = tokens.filter((t) => nameTokens.includes(t)).length;
      if (queryHits > 0 || activeModels.has(model.id)) {
        matchedModels.push(model);
      }
    }

    // 2. Score versioned knowledge documents using lexical + keyword + model/jurisdiction affinity
    const scoredDocs = KNOWLEDGE_DOCUMENTS.map((doc) => {
      if (options.domainCodes && options.domainCodes.length > 0 && !options.domainCodes.includes(doc.domainCode)) {
        return { doc, score: 0 };
      }

      let score = 0;
      const titleLower = doc.title.toLowerCase();
      const domainLower = doc.domainName.toLowerCase();
      const bodyText = [
        doc.title,
        doc.domainName,
        ...doc.keywords,
        ...doc.verifiedFacts,
        ...doc.recommendedWorkflows,
      ]
        .join(" ")
        .toLowerCase();

      for (const tok of tokens) {
        if (doc.keywords.some((k) => k.toLowerCase() === tok)) {
          score += 5;
        } else if (titleLower.includes(tok) || domainLower.includes(tok)) {
          score += 3;
        } else if (bodyText.includes(tok)) {
          score += 1.5;
        }
      }

      // Affinity boost for active store business models
      if (doc.applicableModels.includes("all")) {
        score += 0.5;
      } else if (doc.applicableModels.some((m) => activeModels.has(m as CommerceBusinessModelId))) {
        score += 2.5;
      }

      // Jurisdiction boost when store profile specifies a matching jurisdiction
      if (options.storeProfile?.jurisdictions?.length) {
        const hitJur = options.storeProfile.jurisdictions.some((j) =>
          doc.jurisdictions.includes(j.toUpperCase())
        );
        if (hitJur) score += 2;
      }

      return { doc, score };
    })
      .filter((s) => s.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);

    const documents: RetrievedKnowledgeItem[] = scoredDocs.map(({ doc, score }) => ({
      id: doc.id,
      domainCode: doc.domainCode,
      domainName: KNOWLEDGE_DOMAINS_CATALOG[doc.domainCode],
      title: doc.title,
      version: doc.version,
      origin: doc.origin,
      originUrl: doc.originUrl,
      updatedAt: doc.updatedAt,
      reliability: doc.reliability,
      relevanceScore: Number(score.toFixed(2)),
      verifiedFacts: doc.verifiedFacts,
      jurisdictionRequirements: doc.jurisdictionNotes,
      recommendations: doc.recommendedWorkflows,
    }));

    // 3. Strictly tenant-isolated verified execution examples (NEVER cross storeId!)
    const matchedDomainCodes = new Set(documents.map((d) => d.domainCode));
    const storeId = options.storeProfile?.storeId;
    const verifiedExamples = storeId
      ? (this.examplesByStore.get(storeId) || [])
          .filter((ex) => matchedDomainCodes.size === 0 || matchedDomainCodes.has(ex.domainCode))
          .slice(0, 3)
      : [];

    const assumptions: string[] = [];
    if (!options.storeProfile) {
      assumptions.push(
        "No live StoreBusinessProfile provided; guidance reflects general ecommerce standards rather than store-specific enabled features."
      );
    } else if (options.storeProfile.jurisdictions.length === 0) {
      assumptions.push(
        "Store tax/legal jurisdictions are not explicitly configured; jurisdiction-specific rules require confirmation against merchant tax nexus."
      );
    }

    return {
      query: options.query,
      storeId,
      matchedModels: matchedModels.slice(0, 4),
      documents,
      verifiedExamples,
      distinctions: {
        assumptions,
        storeContextApplied: Boolean(options.storeProfile),
      },
    };
  }
}

export function formatKnowledgePromptDigest(res: KnowledgeRetrievalResponse): string {
  if (res.documents.length === 0 && res.matchedModels.length === 0) {
    return "";
  }

  const lines: string[] = ["COMMERCE DOMAIN KNOWLEDGE (VERIFIED REFERENCES):"];
  for (const doc of res.documents) {
    lines.push(
      `- [${doc.domainCode}] ${doc.title} (v${doc.version}, ${doc.reliability}, origin: ${doc.origin}, updated: ${doc.updatedAt})`
    );
    lines.push(`  Facts: ${doc.verifiedFacts.join(" | ")}`);
    if (doc.jurisdictionRequirements.length > 0) {
      lines.push(`  Jurisdiction Notes: ${doc.jurisdictionRequirements.join(" | ")}`);
    }
    if (doc.recommendations.length > 0) {
      lines.push(`  Recommended SOP: ${doc.recommendations.join(" | ")}`);
    }
  }
  return lines.join("\n");
}

export function listKnowledgeDomains(): Array<{
  code: KnowledgeDomainCode;
  name: string;
  documentCount: number;
}> {
  return (Object.keys(KNOWLEDGE_DOMAINS_CATALOG) as KnowledgeDomainCode[]).map((code) => ({
    code,
    name: KNOWLEDGE_DOMAINS_CATALOG[code],
    documentCount: KNOWLEDGE_DOCUMENTS.filter((d) => d.domainCode === code).length,
  }));
}

export function getKnowledgeDocumentById(id: string): KnowledgeDocument | undefined {
  return KNOWLEDGE_DOCUMENTS.find((d) => d.id === id);
}
