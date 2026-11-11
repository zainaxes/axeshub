import type { AxesBlockCategory, AxesBlockKind } from "../../types/document";

export type AxesOptionFieldType =
  | "text"
  | "textarea"
  | "richtext"
  | "color"
  | "range"
  | "select"
  | "toggle"
  | "url"
  | "image"
  | "number";

export interface AxesOptionField {
  key: string;
  label: string;
  type: AxesOptionFieldType;
  group: "content" | "style" | "layout" | "responsive";
  target?: "props" | "styles" | "responsive";
  min?: number;
  max?: number;
  step?: number;
  options?: { label: string; value: string | number }[];
  placeholder?: string;
}

export interface AxesBlockDefinition {
  type: string;
  upstreamSnippet?: string;
  name: string;
  description: string;
  category: AxesBlockCategory;
  kind: AxesBlockKind;
  /** Parent block types allowed. ["root"] allows top-level placement. */
  allowedParents: string[];
  /** Child block types allowed inside this block. Empty = leaf block. */
  allowedChildren: string[];
  minChildren?: number;
  maxChildren?: number;
  /** True if this block supports inline contenteditable text */
  hasEditableText?: boolean;
  defaultProps: Record<string, unknown>;
  defaultStyles?: Record<string, unknown>;
  options: AxesOptionField[];
}

export const SHARED_STYLE_OPTIONS: AxesOptionField[] = [
  { key: "backgroundColor", label: "Background Color", type: "color", group: "style", target: "styles" },
  { key: "color", label: "Text Color", type: "color", group: "style", target: "styles" },
  { key: "paddingTop", label: "Top Padding (px)", type: "range", group: "layout", target: "styles", min: 0, max: 160, step: 4 },
  { key: "paddingBottom", label: "Bottom Padding (px)", type: "range", group: "layout", target: "styles", min: 0, max: 160, step: 4 },
  { key: "textAlign", label: "Text Alignment", type: "select", group: "layout", target: "styles", options: [
    { label: "Left", value: "left" },
    { label: "Center", value: "center" },
    { label: "Right", value: "right" },
  ] },
  { key: "borderRadius", label: "Corner Radius (px)", type: "range", group: "style", target: "styles", min: 0, max: 32, step: 2 },
];

export const SHARED_RESPONSIVE_OPTIONS: AxesOptionField[] = [
  { key: "hideOnDesktop", label: "Hide on Desktop", type: "toggle", group: "responsive", target: "responsive" },
  { key: "hideOnTablet", label: "Hide on Tablet", type: "toggle", group: "responsive", target: "responsive" },
  { key: "hideOnMobile", label: "Hide on Mobile", type: "toggle", group: "responsive", target: "responsive" },
];
