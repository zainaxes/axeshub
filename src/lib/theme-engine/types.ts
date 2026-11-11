/**
 * Axes Hub THEME ENGINE — CORE TYPE DEFINITIONS
 * 
 * Formal architecture for commerce-native theme definitions, presets,
 * templates, sections, blocks, settings schemas, and dynamic data bindings.
 */

export type TemplateType =
  | "home"
  | "shop"
  | "products"
  | "collection"
  | "category"
  | "product"
  | "contact"
  | "cart"
  | "search"
  | "page"
  | "new-drops"
  | "blog"
  | "article";

export type SectionCategory =
  | "header"
  | "hero"
  | "merchandising"
  | "collections"
  | "editorial"
  | "promotion"
  | "social-proof"
  | "content"
  | "footer";

export type SettingType =
  | "text"
  | "textarea"
  | "richtext"
  | "number"
  | "range"
  | "color"
  | "image"
  | "video"
  | "product"
  | "collection"
  | "select"
  | "radio"
  | "toggle"
  | "alignment"
  | "range_slider";

export interface SettingDefinition {
  id: string;
  type: SettingType;
  label: string;
  default: any;
  description?: string;
  options?: { label: string; value: string | number }[];
  min?: number;
  max?: number;
  step?: number;
  dynamicSourceType?: "product" | "collection" | "store" | "asset";
}

export interface BlockDefinition {
  type: string;
  name: string;
  settings: SettingDefinition[];
  maxPerSection?: number;
}

export interface SectionPreset {
  name: string;
  settings: Record<string, any>;
  blocks?: { type: string; settings: Record<string, any> }[];
}

export interface SectionDefinition {
  type: string;
  name: string;
  category: SectionCategory;
  description: string;
  allowedTemplates?: TemplateType[];
  settings: SettingDefinition[];
  blocks?: BlockDefinition[];
  presets?: SectionPreset[];
  supportsDynamicSources?: boolean;
}

export interface BlockInstance {
  id: string;
  type: string;
  disabled?: boolean;
  settings: Record<string, any>;
}

export interface SectionInstance {
  id: string;
  type: string;
  disabled?: boolean;
  settings: Record<string, any>;
  blocks: BlockInstance[];
}

export interface TemplateDefinition {
  id: string; // e.g. "home", "product-default", "product-luxury", "collection-grid", "new-drops"
  name: string;
  type: TemplateType;
  isCustom?: boolean;
  sections: SectionInstance[];
}

export interface GlobalThemeSettings {
  brand: {
    name: string;
    logoUrl?: string;
    faviconUrl?: string;
    tagline: string;
  };
  colors: {
    primary: string;
    background: string;
    surface: string;
    text: string;
    mutedText: string;
    border: string;
    accent: string;
    saleBadge: string;
    success: string;
  };
  typography: {
    headingFont: string;
    bodyFont: string;
    headingScale: number; // 0.8 - 1.4
    bodyScale: number;
    letterSpacing: string;
  };
  layout: {
    maxContentWidth: number; // 1200, 1440, etc.
    sectionSpacing: number; // px
    cardGap: number;
    containerPadding: number;
  };
  buttons: {
    borderRadius: number; // px
    style: "filled" | "outline" | "pill" | "sharp";
    textTransform: "uppercase" | "none" | "capitalize";
  };
  productCards: {
    aspectRatio: "1:1" | "3:4" | "4:5" | "16:9";
    showSecondImageOnHover: boolean;
    showQuickAdd: boolean;
    showBadges: boolean;
    showSwatches: boolean;
    titleLines: number;
  };
}

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  thumbnail: string;
  globalSettings: GlobalThemeSettings;
  templates: Record<string, TemplateDefinition>; // keyed by template id
}

export interface ThemeCapabilities {
  megaMenu: boolean;
  predictiveSearch: boolean;
  quickView: boolean;
  quickAdd: boolean;
  productFilters: boolean;
  productSorting: boolean;
  swatches: boolean;
  stickyHeader: boolean;
  stickyAddToCart: boolean;
  productRecommendations: boolean;
  cartDrawer: boolean;
  productTabs: boolean;
  newDropsEngine: boolean;
}

export interface ThemeDefinition {
  id: string;
  slug: string;
  name: string;
  version: string;
  developer: string;
  description: string;
  thumbnail: string;
  capabilities: ThemeCapabilities;
  presets: ThemePreset[];
  defaultPresetId: string;
  badge?: string;
  isPro?: boolean;
  isStar?: boolean;
}

export interface PublishedThemeState {
  themeId: string;
  presetId: string;
  version: number;
  publishedAt: string;
  globalSettings: GlobalThemeSettings;
  templates: Record<string, TemplateDefinition>;
  templateAssignments: {
    products: Record<string, string>; // productId -> templateId
    collections: Record<string, string>; // collectionId -> templateId
  };
}

export interface ThemeRevision {
  id: string;
  createdAt: string;
  note: string;
  state: PublishedThemeState;
}

export interface StoreThemeDocument {
  activeDraft: PublishedThemeState;
  published: PublishedThemeState;
  history: ThemeRevision[];
  [key: string]: any;
}

