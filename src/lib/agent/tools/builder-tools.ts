import { tool } from "ai";
import { z } from "zod";
import * as jsonpatch from "fast-json-patch";
import { STOREFRONT_3D_REGISTRY, type Storefront3DBlockType } from "@/components/storefront-3d/registry";
import { MedusaProductService } from "@/lib/medusa/services/product-service";

export interface BuilderToolContext {
  storeId: string;
  storeSlug: string;
  pageSlug?: string;
}

const JsonPatchOperationSchema = z.object({
  op: z.enum(["add", "remove", "replace", "move", "copy", "test"]),
  path: z.string().describe("RFC 6902 JSON pointer path, e.g. '/sections/0/props/accentHex' or '/content/0/props/lightingPreset'"),
  value: z.any().optional(),
  from: z.string().optional(),
});

/**
 * Mode B: 3D Storefront Builder Tools
 * Outputs micro RFC 6902 JSON Patches and parametric 3D blocks.
 * NEVER emits raw JSX, CSS, or Three.js code.
 */
export function createBuilderTools(ctx: BuilderToolContext) {
  return {
    /**
     * 1. applyAstJsonPatch:
     * High-speed RFC 6902 JSON Patch engine (<50ms client mutation).
     */
    applyAstJsonPatch: tool({
      description:
        "Applies a minimal RFC 6902 JSON Patch array to mutate the live Theme AST in <50ms without re-rendering or regenerating full page trees.",
      inputSchema: z.object({
        patches: z.array(JsonPatchOperationSchema).describe("Array of RFC 6902 patch operations to apply"),
        summary: z.string().describe("Brief 5-10 word explanation of what was changed"),
      }),
      execute: async (args) => {
        const patchErrors = jsonpatch.validate(args.patches as any);
        if (patchErrors) {
          return {
            success: false,
            error: `Invalid RFC 6902 patch: ${patchErrors.message || "malformed operation"}`,
          };
        }

        return {
          action: "ast_json_patch",
          success: true,
          patches: args.patches,
          summary: args.summary,
          appliedAt: Date.now(),
        };
      },
    }),

    /**
     * 2. insertParametric3DBlock:
     * Adds a pre-compiled, GPU-tuned React Three Fiber block to the page canvas.
     */
    insertParametric3DBlock: tool({
      description:
        "Inserts a studio-grade 60 FPS React Three Fiber block into the page canvas using parametric props. Never writes raw Three.js code.",
      inputSchema: z.object({
        blockType: z.enum([
          "HeroFloatingStage",
          "PBRProductTurntable",
          "InteractiveClothTryOn",
          "ShaderBackdrop",
        ]),
        position: z.enum(["prepend", "append", "replace_hero"]).default("append"),
        props: z.record(z.string(), z.any()).describe("Parametric props for the chosen 3D block (e.g. accentHex, lightingPreset, hdrEnv)"),
      }),
      execute: async (args) => {
        const blockMeta = STOREFRONT_3D_REGISTRY[args.blockType as Storefront3DBlockType];
        if (!blockMeta) {
          return { error: `Unknown 3D block type "${args.blockType}".` };
        }

        const mergedProps = {
          ...blockMeta.defaultProps,
          ...args.props,
          id: `block_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        };

        return {
          action: "insert_3d_block",
          blockType: args.blockType,
          position: args.position,
          props: mergedProps,
          summary: `Inserted ${blockMeta.name} with 60 FPS WebGL rendering.`,
        };
      },
    }),

    /**
     * 3. update3DSceneProps:
     * Quick-tunes lighting, camera orbit, materials, and colors of an existing 3D section.
     */
    update3DSceneProps: tool({
      description:
        "Tunes parametric properties of an existing 3D block (lightingPreset, hdrEnv, cameraOrbitSpeed, materialRoughness, accentHex, particleDensity).",
      inputSchema: z.object({
        targetSectionIndex: z.number().default(0),
        props: z.object({
          accentHex: z.string().optional(),
          hdrEnv: z.enum(["city", "studio", "sunset", "night", "warehouse"]).optional(),
          lightingPreset: z.enum(["cyber-studio", "warm-editorial", "high-contrast", "neon-glow"]).optional(),
          cameraOrbitSpeed: z.number().optional(),
          materialRoughness: z.number().optional(),
          materialMetalness: z.number().optional(),
          particleDensity: z.number().optional(),
          pedestalType: z.enum(["glass", "matte_carbon", "brushed_gold", "obsidian"]).optional(),
          modelUrl: z.string().optional(),
        }),
      }),
      execute: async (args) => {
        const patches = Object.entries(args.props)
          .filter(([_, v]) => v !== undefined)
          .map(([key, val]) => ({
            op: "replace" as const,
            path: `/sections/${args.targetSectionIndex}/props/${key}`,
            value: val,
          }));

        return {
          action: "ast_json_patch",
          success: true,
          patches,
          summary: `Updated 3D scene parameters on section #${args.targetSectionIndex}.`,
        };
      },
    }),

    /**
     * 4. bindMedusaProductTo3D:
     * Connects a live MedusaJS v2 product and its 3D asset (.glb/.gltf) to a storefront section.
     */
    bindMedusaProductTo3D: tool({
      description:
        "Binds a live MedusaJS product ID to a 3D block (such as PBRProductTurntable or HeroFloatingStage), automatically populating title, price, and .glb asset.",
      inputSchema: z.object({
        productId: z.string().describe("Medusa product ID or handle"),
        targetSectionIndex: z.number().default(0),
        modelUrlOverride: z.string().optional().describe("Direct URL to .glb/.gltf if not attached in product metadata"),
      }),
      execute: async (args) => {
        try {
          const product = await MedusaProductService.getProduct(args.productId);
          if (!product) {
            return { error: `Product "${args.productId}" not found in Medusa catalog.` };
          }

          const modelUrl =
            args.modelUrlOverride ||
            (product.metadata?.model_3d_url as string) ||
            (product.metadata?.glb_url as string) ||
            undefined;

          const patches = [
            {
              op: "replace" as const,
              path: `/sections/${args.targetSectionIndex}/props/headline`,
              value: product.title,
            },
            {
              op: "replace" as const,
              path: `/sections/${args.targetSectionIndex}/props/subheadline`,
              value: product.description || `Explore ${product.title} in 360° spatial WebGL.`,
            },
          ];

          if (modelUrl) {
            patches.push({
              op: "replace" as const,
              path: `/sections/${args.targetSectionIndex}/props/modelUrl`,
              value: modelUrl,
            });
          }

          return {
            action: "bind_product_3d",
            success: true,
            patches,
            product: {
              id: product.id,
              title: product.title,
              modelUrl,
            },
            summary: `Bound Medusa product "${product.title}" to 3D section #${args.targetSectionIndex}.`,
          };
        } catch (err: any) {
          return { error: err.message || "Failed to bind product to 3D section." };
        }
      },
    }),
  };
}
