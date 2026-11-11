import sanitizeHtml from "sanitize-html";

const APPROVED_IFRAME_ORIGINS = [
  "https://www.youtube.com/embed/",
  "https://www.youtube-nocookie.com/embed/",
  "https://player.vimeo.com/video/",
];

/**
 * Checks whether a URL is safe for links and media assets.
 * Allows https:, safe relative paths (/ or #), and optionally mailto:/tel:.
 * Explicitly rejects javascript:, vbscript:, data:, and protocol-relative //.
 */
export function isSafeUrl(
  rawUrl: unknown,
  options: { allowContactSchemes?: boolean; allowHash?: boolean } = {}
): boolean {
  if (typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;

  // Strip control characters before inspection
  const normalized = trimmed.replace(/[\u0000-\u001F\u007F]/g, "");
  const lower = normalized.toLowerCase();

  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("vbscript:") ||
    lower.startsWith("data:") ||
    lower.startsWith("file:") ||
    lower.startsWith("//")
  ) {
    return false;
  }

  if (options.allowHash !== false && normalized.startsWith("#")) {
    return /^#[a-zA-Z0-9_-]*$/.test(normalized);
  }

  if (normalized.startsWith("/")) {
    return !normalized.startsWith("//");
  }

  if (options.allowContactSchemes && (lower.startsWith("mailto:") || lower.startsWith("tel:"))) {
    return true;
  }

  try {
    const parsed = new URL(normalized);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function sanitizeUrl(
  rawUrl: unknown,
  fallback = "#",
  options: { allowContactSchemes?: boolean; allowHash?: boolean } = {}
): string {
  if (typeof rawUrl !== "string") return fallback;
  const trimmed = rawUrl.trim();
  return isSafeUrl(trimmed, options) ? trimmed : fallback;
}

export function isApprovedIframeUrl(rawUrl: unknown): boolean {
  if (typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (!isSafeUrl(trimmed, { allowHash: false })) return false;
  return APPROVED_IFRAME_ORIGINS.some((prefix) => trimmed.startsWith(prefix));
}

export function normalizeEmbedUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (isApprovedIframeUrl(trimmed)) return trimmed;

  // Convert standard YouTube watch / share URLs into approved embed URLs
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:") return null;
    if (url.hostname === "www.youtube.com" || url.hostname === "youtube.com") {
      const videoId = url.searchParams.get("v");
      if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
        return `https://www.youtube-nocookie.com/embed/${videoId}`;
      }
    }
    if (url.hostname === "youtu.be") {
      const videoId = url.pathname.replace(/^\//, "");
      if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
        return `https://www.youtube-nocookie.com/embed/${videoId}`;
      }
    }
    if (url.hostname === "vimeo.com") {
      const videoId = url.pathname.replace(/^\//, "");
      if (/^\d{4,15}$/.test(videoId)) {
        return `https://player.vimeo.com/video/${videoId}`;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Sanitizes rich inline text HTML using sanitize-html with a strict allowlist.
 * Strips scripts, inline event handlers, unsafe URLs, SVG, and arbitrary tags.
 */
export function sanitizeRichTextHtml(dirtyHtml: unknown): string {
  if (typeof dirtyHtml !== "string") return "";

  return sanitizeHtml(dirtyHtml, {
    allowedTags: [
      "p",
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
      "strong",
      "b",
      "em",
      "i",
      "u",
      "s",
      "a",
      "ul",
      "ol",
      "li",
      "blockquote",
      "br",
      "span",
    ],
    allowedAttributes: {
      a: ["href", "target", "rel"],
      span: ["data-highlight"],
    },
    allowedSchemes: ["https", "mailto", "tel"],
    allowedSchemesAppliedToAttributes: ["href"],
    allowProtocolRelative: false,
    transformTags: {
      a: (tagName, attribs) => {
        const safeHref = sanitizeUrl(attribs.href, "#", {
          allowContactSchemes: true,
          allowHash: true,
        });
        const target = attribs.target === "_blank" ? "_blank" : undefined;
        return {
          tagName,
          attribs: {
            href: safeHref,
            ...(target ? { target: "_blank", rel: "noopener noreferrer" } : {}),
          },
        };
      },
    },
  });
}
