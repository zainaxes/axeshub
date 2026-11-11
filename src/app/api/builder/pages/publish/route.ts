import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getStoreAndClient } from "@/lib/current-store";
import { publishGrapesPage } from "@/lib/axes-builder/persistence/pages-repository";

export async function POST(req: Request) {
  try {
    const { storeId, client, ctx } = await getStoreAndClient();
    const body = await req.json();

    const slug = String(body.slug || "home")
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-|-$/g, "") || "home";
    const title = String(body.title || "Home").trim().slice(0, 200) || "Home";
    const projectData =
      body.projectData && typeof body.projectData === "object"
        ? (body.projectData as Record<string, unknown>)
        : {};
    const html = typeof body.html === "string" ? body.html : "";
    const css = typeof body.css === "string" ? body.css : "";

    const res = await publishGrapesPage(client, {
      storeId,
      userId: ctx.userId,
      slug,
      title,
      projectData,
      html,
      css,
    });

    if (!res.ok) {
      return NextResponse.json({ success: false, error: res.error }, { status: 500 });
    }

    const publicUrl =
      slug === "home"
        ? `/s/${ctx.storeSlug}`
        : `/s/${ctx.storeSlug}/pages/${slug}`;

    try {
      revalidatePath(`/s/${ctx.storeSlug}`);
      revalidatePath(`/s/${ctx.storeSlug}/pages/${slug}`);
    } catch {
      // Ignore outside Next.js request context
    }

    return NextResponse.json({
      success: true,
      pageId: res.pageId,
      publishedAt: res.publishedAt,
      publicUrl,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to publish page.";
    const status = message.toLowerCase().includes("unauthorized") ? 401 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
