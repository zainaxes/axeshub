import { z } from "zod";
import { sanitizeBlockStyles } from "../serialization/sanitize-css";
import { normalizeEmbedUrl, sanitizeRichTextHtml, sanitizeUrl } from "../serialization/sanitize-html";

export const AXES_MAX_TREE_DEPTH = 8;
export const AXES_MAX_TOTAL_NODES = 250;

export const AxesBlockStylesSchema = z
  .object({
    backgroundColor: z.string().max(64).optional(),
    color: z.string().max(64).optional(),
    backgroundImage: z.string().max(1024).optional(),
    paddingTop: z.number().min(0).max(240).optional(),
    paddingBottom: z.number().min(0).max(240).optional(),
    paddingLeft: z.number().min(0).max(160).optional(),
    paddingRight: z.number().min(0).max(160).optional(),
    marginTop: z.number().min(0).max(240).optional(),
    marginBottom: z.number().min(0).max(240).optional(),
    borderRadius: z.number().min(0).max(64).optional(),
    borderWidth: z.number().min(0).max(12).optional(),
    borderColor: z.string().max(64).optional(),
    textAlign: z.enum(["left", "center", "right"]).optional(),
    maxWidth: z.string().max(32).optional(),
    minHeight: z.number().min(0).max(1200).optional(),
    gap: z.number().min(0).max(96).optional(),
  })
  .strict();

export const AxesResponsiveConfigSchema = z
  .object({
    hideOnDesktop: z.boolean().optional(),
    hideOnTablet: z.boolean().optional(),
    hideOnMobile: z.boolean().optional(),
    colSpanDesktop: z.number().int().min(1).max(12).optional(),
    colSpanTablet: z.number().int().min(1).max(12).optional(),
    colSpanMobile: z.number().int().min(1).max(12).optional(),
  })
  .strict();

export type AxesBlockNodeRaw = {
  id: string;
  type: string;
  version: number;
  props: Record<string, unknown>;
  styles?: z.infer<typeof AxesBlockStylesSchema>;
  responsive?: z.infer<typeof AxesResponsiveConfigSchema>;
  children?: AxesBlockNodeRaw[];
  unknownLegacyData?: unknown;
};

export const AxesBlockNodeSchema: z.ZodType<AxesBlockNodeRaw> = z.lazy(() =>
  z.object({
    id: z.string().min(1).max(64).regex(/^[a-zA-Z0-9_-]+$/),
    type: z.string().min(1).max(64),
    version: z.number().int().min(1).max(100),
    props: z.record(z.string(), z.unknown()),
    styles: AxesBlockStylesSchema.optional(),
    responsive: AxesResponsiveConfigSchema.optional(),
    children: z.array(AxesBlockNodeSchema).optional(),
    unknownLegacyData: z.unknown().optional(),
  })
);

/**
 * Sanitizes props for a specific block type so untrusted HTML/URLs/CSS cannot persist.
 */
export function sanitizeBlockProps(type: string, rawProps: Record<string, unknown>): Record<string, unknown> {
  const props: Record<string, unknown> = {};

  for (const [key, val] of Object.entries(rawProps)) {
    if (key === "html" || key === "body" || key === "subheading") {
      props[key] = sanitizeRichTextHtml(val);
    } else if (key === "ctaHref" || key === "href") {
      props[key] = sanitizeUrl(val, "#", { allowContactSchemes: true, allowHash: true });
    } else if (key === "src" || key === "imageUrl" || key === "backgroundImage") {
      props[key] = typeof val === "string" && val.trim() === "" ? "" : sanitizeUrl(val, "", { allowHash: false });
    } else if (key === "embedUrl") {
      props[key] = normalizeEmbedUrl(val) || "";
    } else if (key === "items" && type === "faq-accordion" && Array.isArray(val)) {
      props[key] = val.slice(0, 30).map((item) => {
        const entry = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
        return {
          question: typeof entry.question === "string" ? entry.question.slice(0, 300) : "Question",
          answer: typeof entry.answer === "string" ? entry.answer.slice(0, 2000) : "",
        };
      });
    } else if (typeof val === "string") {
      props[key] = val.slice(0, 10000);
    } else if (typeof val === "number" || typeof val === "boolean" || val === null) {
      props[key] = val;
    }
  }

  return props;
}

export function sanitizeBlockNode(node: AxesBlockNodeRaw): AxesBlockNodeRaw {
  return {
    id: node.id,
    type: node.type,
    version: node.version,
    props: sanitizeBlockProps(node.type, node.props || {}),
    styles: sanitizeBlockStyles(node.styles),
    responsive: node.responsive || {},
    children: (node.children || []).map(sanitizeBlockNode),
    ...(node.unknownLegacyData !== undefined ? { unknownLegacyData: node.unknownLegacyData } : {}),
  };
}
