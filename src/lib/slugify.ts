/**
 * Convert a string to a URL-safe slug.
 * Examples:
 *   "Black Baggy T-Shirt" → "black-baggy-t-shirt"
 *   "  Hello   World  "   → "hello-world"
 */
export function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-") // Replace spaces with hyphens
    .replace(/[^\w-]+/g, "") // Remove non-word chars (except hyphens)
    .replace(/--+/g, "-") // Collapse multiple hyphens
    .replace(/^-+/, "") // Trim leading hyphens
    .replace(/-+$/, ""); // Trim trailing hyphens
}
