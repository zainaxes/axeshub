import { z } from "zod";

/**
 * 3D Storefront Block Schemas & Defaults
 * Strict Zod definitions ensure small 7B-8B models produce 100% valid parametric props.
 */

export const HeroFloatingStagePropsSchema = z.object({
  headline: z.string().default("Spatial Masterpiece"),
  subheadline: z.string().default("Engineered with sub-millimeter precision in WebGL."),
  badge: z.string().default("Exclusive Edition"),
  price: z.string().optional(),
  ctaText: z.string().default("Acquire Now"),
  ctaLink: z.string().default("#buy"),
  pedestalType: z.enum(["glass", "matte_carbon", "brushed_gold", "obsidian"]).default("glass"),
  showcaseGeometry: z.enum(["watch", "sneaker", "crystal", "cube", "torus"]).default("watch"),
  accentHex: z.string().default("#10b981"),
  hdrEnv: z.enum(["city", "studio", "sunset", "night", "warehouse"]).default("studio"),
  cameraOrbitSpeed: z.number().min(0).max(5).default(0.8),
  floatIntensity: z.number().min(0).max(5).default(1.2),
  modelUrl: z.string().optional(),
});

export type HeroFloatingStageProps = z.infer<typeof HeroFloatingStagePropsSchema>;

export const PBRProductTurntablePropsSchema = z.object({
  title: z.string().default("360° Studio Inspection"),
  subtitle: z.string().default("Drag or swipe to rotate with physically based lighting."),
  modelUrl: z.string().optional(),
  fallbackGeometry: z.enum(["watch", "sneaker", "ring", "perfume"]).default("watch"),
  accentHex: z.string().default("#d4af37"),
  materialRoughness: z.number().min(0).max(1).default(0.2),
  materialMetalness: z.number().min(0).max(1).default(0.85),
  lightingPreset: z.enum(["cyber-studio", "warm-editorial", "high-contrast", "neon-glow"]).default("cyber-studio"),
  autoRotate: z.boolean().default(true),
  autoRotateSpeed: z.number().min(0).max(10).default(1.5),
  enableZoom: z.boolean().default(true),
  showPedestal: z.boolean().default(true),
});

export type PBRProductTurntableProps = z.infer<typeof PBRProductTurntablePropsSchema>;

export const InteractiveClothTryOnPropsSchema = z.object({
  heading: z.string().default("Fabric & Draping Simulator"),
  subheading: z.string().default("Inspect weave textures, tension, and light reflections."),
  fabricType: z.enum(["silk", "cashmere", "leather", "denim", "technical-nylon"]).default("silk"),
  colorHex: z.string().default("#0C5132"),
  windVelocity: z.number().min(0).max(5).default(1.0),
  roughness: z.number().min(0).max(1).default(0.3),
  sheenIntensity: z.number().min(0).max(2).default(1.5),
  allowInteractiveStretch: z.boolean().default(true),
});

export type InteractiveClothTryOnProps = z.infer<typeof InteractiveClothTryOnPropsSchema>;

export const ShaderBackdropPropsSchema = z.object({
  variant: z.enum(["aurora-flow", "particle-wave", "cyber-grid", "dark-nebula"]).default("aurora-flow"),
  primaryColor: z.string().default("#10b981"),
  secondaryColor: z.string().default("#064e3b"),
  particleDensity: z.number().min(50).max(2000).default(350),
  animationSpeed: z.number().min(0.1).max(3).default(1.0),
  interactiveMouseDrift: z.boolean().default(true),
});

export type ShaderBackdropProps = z.infer<typeof ShaderBackdropPropsSchema>;

export type Storefront3DBlockType =
  | "HeroFloatingStage"
  | "PBRProductTurntable"
  | "InteractiveClothTryOn"
  | "ShaderBackdrop";

export const STOREFRONT_3D_REGISTRY: Record<
  Storefront3DBlockType,
  {
    name: string;
    description: string;
    defaultProps: Record<string, any>;
  }
> = {
  HeroFloatingStage: {
    name: "Hero Floating 3D Stage",
    description: "Full-width hero section featuring a floating 3D showcase on a luxury pedestal with HDR reflections.",
    defaultProps: {
      headline: "Spatial Masterpiece",
      subheadline: "Engineered with sub-millimeter precision in WebGL.",
      badge: "Exclusive Edition",
      ctaText: "Acquire Now",
      ctaLink: "#buy",
      pedestalType: "glass",
      showcaseGeometry: "watch",
      accentHex: "#10b981",
      hdrEnv: "studio",
      cameraOrbitSpeed: 0.8,
      floatIntensity: 1.2,
    },
  },
  PBRProductTurntable: {
    name: "PBR Product Turntable",
    description: "Interactive 360-degree product turntable with studio lighting, metallic reflections, and orbit zoom.",
    defaultProps: {
      title: "360° Studio Inspection",
      subtitle: "Drag or swipe to rotate with physically based lighting.",
      fallbackGeometry: "watch",
      accentHex: "#d4af37",
      materialRoughness: 0.2,
      materialMetalness: 0.85,
      lightingPreset: "cyber-studio",
      autoRotate: true,
      autoRotateSpeed: 1.5,
      enableZoom: true,
      showPedestal: true,
    },
  },
  InteractiveClothTryOn: {
    name: "Interactive Fabric & Cloth Try-On",
    description: "GPU-driven real-time fabric drape and material weave simulator for apparel and luxury goods.",
    defaultProps: {
      heading: "Fabric & Draping Simulator",
      subheading: "Inspect weave textures, tension, and light reflections.",
      fabricType: "silk",
      colorHex: "#0C5132",
      windVelocity: 1.0,
      roughness: 0.3,
      sheenIntensity: 1.5,
      allowInteractiveStretch: true,
    },
  },
  ShaderBackdrop: {
    name: "GPU Shader Backdrop",
    description: "High-performance dynamic WebGL shader background featuring particle waves and smooth chromatic flows.",
    defaultProps: {
      variant: "aurora-flow",
      primaryColor: "#10b981",
      secondaryColor: "#064e3b",
      particleDensity: 350,
      animationSpeed: 1.0,
      interactiveMouseDrift: true,
    },
  },
};
