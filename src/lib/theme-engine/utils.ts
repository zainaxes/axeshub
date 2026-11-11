/**
 * Axes Hub THEME ENGINE — LINK & ROUTING UTILITIES
 * 
 * Safely resolves dynamic store link templates (e.g. `/s/[store]/new-drops`)
 * into concrete, valid Next.js App Router paths without bracket syntax errors.
 */

export function resolveStoreHref(
  href: string | undefined | null,
  storeSlug: string,
  fallback: string = `/s/${storeSlug}`
): string {
  if (!href || typeof href !== "string") return fallback;

  let resolved = href.trim();

  // Anchors, external links, and special protocols remain unchanged
  if (
    resolved.startsWith("#") ||
    resolved.startsWith("http://") ||
    resolved.startsWith("https://") ||
    resolved.startsWith("mailto:") ||
    resolved.startsWith("tel:")
  ) {
    return resolved;
  }

  // Replace placeholder tokens [store], [storeSlug], [store_slug]
  if (storeSlug) {
    resolved = resolved
      .replace(/\[store\]/gi, storeSlug)
      .replace(/\[storeSlug\]/gi, storeSlug)
      .replace(/\[store_slug\]/gi, storeSlug);
  } else {
    resolved = resolved
      .replace(/\[store\]/gi, "store")
      .replace(/\[storeSlug\]/gi, "store")
      .replace(/\[store_slug\]/gi, "store");
  }

  // If path starts with root slash (e.g. `/new-drops` or `/catalog`), ensure `/s/${storeSlug}` prefix
  if (resolved.startsWith("/") && !resolved.startsWith(`/s/`)) {
    resolved = `/s/${storeSlug || "store"}${resolved}`;
  }

  // Safeguard: Remove any residual square brackets to prevent Next.js Link crash
  resolved = resolved.replace(/\[.*?\]/g, "");

  return resolved || fallback;
}
