import type { AxesPageDocument } from "./document";

export interface BuilderPageSummary {
  id: string;
  pageName: string;
  pageSlug: string;
  isPublished: boolean;
  revision: number;
  updatedAt: string;
}

export interface BuilderPageRecord {
  id: string;
  store_id: string;
  page_name: string;
  page_slug: string;
  html: string | null;
  css: string | null;
  components_json: unknown;
  styles_json: unknown;
  draft_document_json: AxesPageDocument | null;
  published_document_json: AxesPageDocument | null;
  draft_compiled_html: string | null;
  draft_compiled_css: string | null;
  compiled_html: string | null;
  compiled_css: string | null;
  schema_version: number;
  renderer_version: string;
  revision: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}
