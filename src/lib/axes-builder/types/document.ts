export type AxesBreakpoint = "desktop" | "tablet" | "mobile";

export type AxesBlockKind = "structure" | "inner";

export type AxesBlockCategory =
  | "intro"
  | "columns"
  | "content"
  | "media"
  | "commerce"
  | "forms"
  | "inner";

export interface AxesBlockStyles {
  backgroundColor?: string;
  color?: string;
  backgroundImage?: string;
  paddingTop?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  paddingRight?: number;
  marginTop?: number;
  marginBottom?: number;
  borderRadius?: number;
  borderWidth?: number;
  borderColor?: string;
  textAlign?: "left" | "center" | "right";
  maxWidth?: string;
  minHeight?: number;
  gap?: number;
}

export interface AxesResponsiveConfig {
  hideOnDesktop?: boolean;
  hideOnTablet?: boolean;
  hideOnMobile?: boolean;
  colSpanDesktop?: number; // 1..12
  colSpanTablet?: number;  // 1..12
  colSpanMobile?: number;  // 1..12
}

export interface AxesBlockNode {
  id: string;
  type: string;
  version: number;
  props: Record<string, unknown>;
  styles?: AxesBlockStyles;
  responsive?: AxesResponsiveConfig;
  children?: AxesBlockNode[];
  /** Preserved raw payload for unknown/unsupported legacy blocks */
  unknownLegacyData?: unknown;
}

export interface AxesPageSettings {
  widthMode: "standard" | "wide" | "full";
  background: string;
  textColor: string;
  accentColor: string;
  fontFamily: string;
}

export interface AxesPageMetadata {
  createdAt?: string;
  updatedAt?: string;
  publishedAt?: string;
  legacySource?: "legacy-html" | "theme_config" | "axes";
}

export interface AxesPageDocument {
  schemaVersion: number;
  rendererVersion: string;
  pageId: string;
  storeId: string;
  title: string;
  slug: string;
  root: AxesBlockNode[];
  settings: AxesPageSettings;
  metadata: AxesPageMetadata;
}
