export interface WebSearchResultItem {
  title: string;
  url: string;
  publisher: string;
  snippet: string;
  publishedAt: string | null;
  retrievedAt: string;
}

export interface WebSearchResponse {
  query: string;
  sanitizedQuery: string;
  provider: string;
  retrievedAt: string;
  results: WebSearchResultItem[];
  warnings: string[];
}

export type SourceFreshnessStatus = "recent" | "aging" | "outdated" | "unknown_date";

export interface RetrievedWebPage {
  requestedUrl: string;
  finalUrl: string;
  title: string;
  publisher: string;
  description: string | null;
  publishedAt: string | null;
  modifiedAt: string | null;
  retrievedAt: string;
  freshnessStatus: SourceFreshnessStatus;
  httpStatus: number;
  contentType: string;
  excerpt: string;
  relevantPassages: string[];
  untrustedWrappedContent: string;
  injectionSignalsDetected: string[];
  truncated: boolean;
  fromRunCache?: boolean;
}

export interface SourceConflictItem {
  topic: string;
  severity: "minor" | "material";
  description: string;
  sources: Array<{
    url: string;
    title: string;
    publishedAt: string | null;
    claimExcerpt: string;
  }>;
}

export interface SourceComparisonReport {
  topic: string;
  retrievedAt: string;
  sourcesAnalyzed: Array<{
    url: string;
    title: string;
    publisher: string;
    publishedAt: string | null;
    freshnessStatus: SourceFreshnessStatus;
    injectionSignalsCount: number;
  }>;
  unavailableSources: Array<{ url: string; reason: string }>;
  researchFindings: Array<{
    claim: string;
    sourceUrl: string;
    sourceTitle: string;
    publishedAt: string | null;
  }>;
  verifiedFacts: Array<{
    fact: string;
    corroboratedByUrls: string[];
    confidence: "high" | "medium";
  }>;
  conflicts: SourceConflictItem[];
  outdatedWarnings: string[];
  estimates: string[];
  assumptions: string[];
  recommendations: string[];
}
