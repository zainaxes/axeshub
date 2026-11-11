import type { AxesBlockStyles } from "../types/document";
import { isSafeUrl } from "./sanitize-html";

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const RGB_COLOR_RE = /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/;
const NAMED_SAFE_COLORS = new Set(["transparent", "inherit", "currentcolor"]);

const FORBIDDEN_CSS_TOKENS = [
  "@import",
  "expression(",
  "javascript:",
  "vbscript:",
  "-moz-binding",
  "behavior:",
  "<",
  ">",
  "{",
  "}",
  ";",
];

export function hasForbiddenCssSyntax(value: string): boolean {
  const lower = value.toLowerCase();
  return FORBIDDEN_CSS_TOKENS.some((token) => lower.includes(token));
}

export function isSafeColor(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed || hasForbiddenCssSyntax(trimmed)) return false;
  return (
    HEX_COLOR_RE.test(trimmed) ||
    RGB_COLOR_RE.test(trimmed) ||
    NAMED_SAFE_COLORS.has(trimmed.toLowerCase())
  );
}

export function sanitizeColor(value: unknown, fallback?: string): string | undefined {
  if (isSafeColor(value)) return value.trim();
  return fallback;
}

function clampInt(value: unknown, min: number, max: number): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function sanitizeMaxWidth(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed || hasForbiddenCssSyntax(trimmed)) return undefined;
  if (/^(?:100%|\d{2,4}px|\d{2,3}rem)$/.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

/**
 * Sanitizes block style properties against a strict CSS allowlist.
 * Rejects @import, url() to unapproved origins, expression(), and injection tokens.
 */
export function sanitizeBlockStyles(raw: unknown): AxesBlockStyles {
  if (!raw || typeof raw !== "object") return {};
  const input = raw as Record<string, unknown>;
  const out: AxesBlockStyles = {};

  const bg = sanitizeColor(input.backgroundColor);
  if (bg) out.backgroundColor = bg;

  const color = sanitizeColor(input.color);
  if (color) out.color = color;

  if (typeof input.backgroundImage === "string") {
    const candidate = input.backgroundImage.trim();
    if (!hasForbiddenCssSyntax(candidate) && isSafeUrl(candidate, { allowHash: false })) {
      out.backgroundImage = candidate;
    }
  }

  const pt = clampInt(input.paddingTop, 0, 240);
  if (pt !== undefined) out.paddingTop = pt;
  const pb = clampInt(input.paddingBottom, 0, 240);
  if (pb !== undefined) out.paddingBottom = pb;
  const pl = clampInt(input.paddingLeft, 0, 160);
  if (pl !== undefined) out.paddingLeft = pl;
  const pr = clampInt(input.paddingRight, 0, 160);
  if (pr !== undefined) out.paddingRight = pr;

  const mt = clampInt(input.marginTop, 0, 240);
  if (mt !== undefined) out.marginTop = mt;
  const mb = clampInt(input.marginBottom, 0, 240);
  if (mb !== undefined) out.marginBottom = mb;

  const br = clampInt(input.borderRadius, 0, 64);
  if (br !== undefined) out.borderRadius = br;
  const bw = clampInt(input.borderWidth, 0, 12);
  if (bw !== undefined) out.borderWidth = bw;

  const bc = sanitizeColor(input.borderColor);
  if (bc) out.borderColor = bc;

  if (input.textAlign === "left" || input.textAlign === "center" || input.textAlign === "right") {
    out.textAlign = input.textAlign;
  }

  const mw = sanitizeMaxWidth(input.maxWidth);
  if (mw) out.maxWidth = mw;

  const mh = clampInt(input.minHeight, 0, 1200);
  if (mh !== undefined) out.minHeight = mh;

  const gap = clampInt(input.gap, 0, 96);
  if (gap !== undefined) out.gap = gap;

  return out;
}

/**
 * Converts sanitized AxesBlockStyles into a deterministic CSS declaration list.
 */
export function blockStylesToCssDeclarations(styles: AxesBlockStyles | undefined): string {
  if (!styles) return "";
  const safe = sanitizeBlockStyles(styles);
  const decls: string[] = [];

  if (safe.backgroundColor) decls.push(`background-color: ${safe.backgroundColor}`);
  if (safe.color) decls.push(`color: ${safe.color}`);
  if (safe.backgroundImage) {
    const encoded = encodeURI(safe.backgroundImage).replace(/["'()]/g, "");
    decls.push(`background-image: url("${encoded}")`);
    decls.push("background-size: cover");
    decls.push("background-position: center");
  }
  if (safe.paddingTop !== undefined) decls.push(`padding-top: ${safe.paddingTop}px`);
  if (safe.paddingBottom !== undefined) decls.push(`padding-bottom: ${safe.paddingBottom}px`);
  if (safe.paddingLeft !== undefined) decls.push(`padding-left: ${safe.paddingLeft}px`);
  if (safe.paddingRight !== undefined) decls.push(`padding-right: ${safe.paddingRight}px`);
  if (safe.marginTop !== undefined) decls.push(`margin-top: ${safe.marginTop}px`);
  if (safe.marginBottom !== undefined) decls.push(`margin-bottom: ${safe.marginBottom}px`);
  if (safe.borderRadius !== undefined) decls.push(`border-radius: ${safe.borderRadius}px`);
  if (safe.borderWidth !== undefined && safe.borderWidth > 0) {
    decls.push(`border: ${safe.borderWidth}px solid ${safe.borderColor || "#e2e2d9"}`);
  }
  if (safe.textAlign) decls.push(`text-align: ${safe.textAlign}`);
  if (safe.maxWidth) decls.push(`max-width: ${safe.maxWidth}`);
  if (safe.minHeight !== undefined && safe.minHeight > 0) decls.push(`min-height: ${safe.minHeight}px`);
  if (safe.gap !== undefined) decls.push(`gap: ${safe.gap}px`);

  return decls.join("; ");
}
