import { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://axeshub.zainaxes.com";
  const now = new Date();

  const pages = [
    { path: "/", changeFrequency: "daily" as const, priority: 1.0 },
    { path: "/features", changeFrequency: "weekly" as const, priority: 0.9 },
    { path: "/architecture", changeFrequency: "weekly" as const, priority: 0.9 },
    { path: "/pricing", changeFrequency: "weekly" as const, priority: 0.9 },
    { path: "/about", changeFrequency: "monthly" as const, priority: 0.8 },
    { path: "/blog", changeFrequency: "weekly" as const, priority: 0.8 },
    { path: "/contact", changeFrequency: "monthly" as const, priority: 0.7 },
    { path: "/work/command-os", changeFrequency: "monthly" as const, priority: 0.8 },
    { path: "/work/axes-builder", changeFrequency: "monthly" as const, priority: 0.8 },
    { path: "/work/storefront-engine", changeFrequency: "monthly" as const, priority: 0.8 },
    {
      path: "/blog/reach-new-heights-enhance-your-workflows-with-cutting-edge-ai",
      changeFrequency: "monthly" as const,
      priority: 0.7,
    },
    {
      path: "/blog/transform-your-outcomes-leveraging-ai-for-intelligent-workflow-solutions",
      changeFrequency: "monthly" as const,
      priority: 0.7,
    },
    {
      path: "/blog/unleash-incredible-results-transform-your-workflows-with-the-power-of-ai",
      changeFrequency: "monthly" as const,
      priority: 0.7,
    },
    { path: "/login", changeFrequency: "monthly" as const, priority: 0.6 },
    { path: "/create-store", changeFrequency: "monthly" as const, priority: 0.8 },
    { path: "/privacy", changeFrequency: "monthly" as const, priority: 0.6 },
    { path: "/terms", changeFrequency: "monthly" as const, priority: 0.6 },
    { path: "/llms.txt", changeFrequency: "weekly" as const, priority: 0.6 },
    { path: "/openapi.yaml", changeFrequency: "monthly" as const, priority: 0.6 },
  ];

  return pages.map((p) => ({
    url: `${baseUrl}${p.path}`,
    lastModified: now,
    changeFrequency: p.changeFrequency,
    priority: p.priority,
  }));
}
