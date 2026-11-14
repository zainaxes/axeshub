import type { AxesPageDocument } from "./document";

export interface BuilderPageSummary {
  id: string;
  pageName: string;
  pageSlug: string;
  isPublished: boolean;
  revision: number;
  updatedAt: string;
  themeId?: string;
  pageType?: string;
  isSystem?: boolean;
  isRequired?: boolean;
  isEnabled?: boolean;
  showInNavigation?: boolean;
  navLocation?: "main" | "footer" | "both" | "none";
  sortOrder?: number;
  seoTitle?: string | null;
  seoDescription?: string | null;
}

export interface BuilderPageRecord {
  id: string;
  store_id: string;
  page_name: string;
  page_slug: string;
  theme_id?: string;
  page_type?: string;
  is_system?: boolean;
  is_required?: boolean;
  is_enabled?: boolean;
  show_in_navigation?: boolean;
  nav_location?: "main" | "footer" | "both" | "none";
  sort_order?: number;
  seo_title?: string | null;
  seo_description?: string | null;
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
