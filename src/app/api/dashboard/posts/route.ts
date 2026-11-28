import { NextResponse } from "next/server";
import { getStoreAndClient } from "@/lib/current-store";
import { slugify } from "@/lib/slugify";

export const dynamic = "force-dynamic";

export interface BlogPostItem {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImage: string;
  category: string;
  author: string;
  status: "published" | "draft";
  createdAt: string;
}

export async function GET() {
  try {
    const { storeId, client } = await getStoreAndClient();
    const { data: store } = await client
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .maybeSingle();

    const posts: BlogPostItem[] = Array.isArray((store as any)?.theme_config?.blog_posts)
      ? (store as any).theme_config.blog_posts
      : [];

    return NextResponse.json({ success: true, data: posts });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: Request) {
  try {
    const { storeId, client } = await getStoreAndClient();
    const body = await req.json();

    const title = String(body.title || "").trim();
    if (!title) {
      return NextResponse.json({ success: false, error: "Title is required." }, { status: 400 });
    }

    const { data: store } = await client
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .maybeSingle();

    const themeConfig = ((store as any)?.theme_config as Record<string, any>) || {};
    const existing: BlogPostItem[] = Array.isArray(themeConfig.blog_posts) ? themeConfig.blog_posts : [];

    const postId = body.id || crypto.randomUUID();
    const baseSlug = slugify(body.slug || title) || `post-${Date.now()}`;
    const newPost: BlogPostItem = {
      id: postId,
      title,
      slug: baseSlug,
      excerpt: String(body.excerpt || "").trim(),
      content: String(body.content || "").trim(),
      coverImage: String(body.coverImage || "").trim(),
      category: String(body.category || "Journal").trim(),
      author: String(body.author || "Editorial").trim(),
      status: body.status === "draft" ? "draft" : "published",
      createdAt: body.createdAt || new Date().toISOString(),
    };

    const idx = existing.findIndex((p) => p.id === postId);
    const updated = idx >= 0 ? existing.map((p, i) => (i === idx ? newPost : p)) : [newPost, ...existing];

    const { error } = await client
      .from("stores")
      .update({ theme_config: { ...themeConfig, blog_posts: updated } })
      .eq("id", storeId);

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, data: newPost });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || "Failed to save post" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { storeId, client } = await getStoreAndClient();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ success: false, error: "Missing post id" }, { status: 400 });
    }

    const { data: store } = await client
      .from("stores")
      .select("theme_config")
      .eq("id", storeId)
      .maybeSingle();

    const themeConfig = ((store as any)?.theme_config as Record<string, any>) || {};
    const existing: BlogPostItem[] = Array.isArray(themeConfig.blog_posts) ? themeConfig.blog_posts : [];
    const updated = existing.filter((p) => p.id !== id);

    const { error } = await client
      .from("stores")
      .update({ theme_config: { ...themeConfig, blog_posts: updated } })
      .eq("id", storeId);

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || "Failed to delete post" }, { status: 500 });
  }
}
