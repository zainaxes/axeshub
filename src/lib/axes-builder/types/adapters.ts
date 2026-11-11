import type { AxesPageDocument } from "./document";
import type { BuilderPageSummary } from "./persistence";
import type { PublicCategory, PublicProduct } from "@/lib/types";

export interface AxesEditorContext {
  userId: string;
  storeId: string;
  storeName: string;
  storeSlug: string;
  canPublish: boolean;
  pages: BuilderPageSummary[];
}

export interface LoadPageInput {
  pageId?: string;
  slug?: string;
}

export interface LoadPageResult {
  success: boolean;
  pageId?: string;
  revision?: number;
  isPublished?: boolean;
  document?: AxesPageDocument;
  updatedAt?: string;
  error?: string;
}

export interface SaveDraftInput {
  pageId?: string;
  slug: string;
  title: string;
  expectedRevision: number;
  document: AxesPageDocument;
}

export interface SaveDraftResult {
  success: boolean;
  conflict?: boolean;
  pageId?: string;
  revision?: number;
  latestRevision?: number;
  latestDocument?: AxesPageDocument;
  updatedAt?: string;
  error?: string;
}

export interface PublishPageInput {
  pageId?: string;
  slug: string;
  title: string;
  expectedRevision: number;
  document: AxesPageDocument;
}

export interface PublishPageResult {
  success: boolean;
  conflict?: boolean;
  pageId?: string;
  revision?: number;
  publishedAt?: string;
  publicUrl?: string;
  error?: string;
}

export interface UploadAssetInput {
  file: File;
  pageId?: string;
}

export interface UploadAssetResult {
  success: boolean;
  url?: string;
  storagePath?: string;
  error?: string;
}

export interface CatalogQuery {
  search?: string;
  categoryId?: string;
  limit?: number;
}

export interface CatalogQueryResult {
  success: boolean;
  products: PublicProduct[];
  categories: PublicCategory[];
  error?: string;
}

export interface AxesPlatformAdapter {
  getEditorContext(): Promise<AxesEditorContext>;
  loadPage(input: LoadPageInput): Promise<LoadPageResult>;
  saveDraft(input: SaveDraftInput): Promise<SaveDraftResult>;
  publishPage(input: PublishPageInput): Promise<PublishPageResult>;
  uploadAsset(input: UploadAssetInput): Promise<UploadAssetResult>;
  getCatalogItems(input?: CatalogQuery): Promise<CatalogQueryResult>;
}
