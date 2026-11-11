import { z } from "zod";
import { AxesBlockNodeSchema } from "./block.schema";

export const AXES_CURRENT_SCHEMA_VERSION = 1;
export const AXES_RENDERER_VERSION = "1.0.0";

export const AxesPageSettingsSchema = z.object({
  widthMode: z.enum(["standard", "wide", "full"]).default("standard"),
  background: z.string().max(64).default("#ffffff"),
  textColor: z.string().max(64).default("#111111"),
  accentColor: z.string().max(64).default("#111111"),
  fontFamily: z.string().max(120).default("Inter, system-ui, sans-serif"),
});

export const AxesPageMetadataSchema = z.object({
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
  publishedAt: z.string().optional(),
  legacySource: z.enum(["legacy-html", "theme_config", "axes"]).optional(),
});

export const AxesPageDocumentSchema = z.object({
  schemaVersion: z.number().int().min(1).max(10),
  rendererVersion: z.string().min(1).max(32),
  pageId: z.string().min(1).max(128),
  storeId: z.string().min(1).max(128),
  title: z.string().min(1).max(200),
  slug: z.string().min(1).max(120).regex(/^[a-z0-9-]+$/),
  root: z.array(AxesBlockNodeSchema),
  settings: AxesPageSettingsSchema,
  metadata: AxesPageMetadataSchema,
});
