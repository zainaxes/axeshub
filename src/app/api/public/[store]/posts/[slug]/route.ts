import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

export async function GET(
  req: Request,
  props: { params: Promise<{ store: string; slug: string }> }
) {
  const { store: storeSlug, slug } = await props.params;
  const rateCheck = checkRateLimit(getClientIp(req), 60);
  if (!rateCheck.allowed) return rateCheck.response;

  const supabase = createAdminClient();
  const { data: store } = await supabase
    .from("stores")
    .select("id, theme_config")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (!store) {
    return NextResponse.json({ error: "Store not found" }, { status: 404, headers: CORS_HEADERS });
  }

  const allPosts = Array.isArray((store as any)?.theme_config?.blog_posts)
    ? (store as any).theme_config.blog_posts
    : [];

  const post = allPosts.find((p: any) => p.slug === slug && p.status !== "draft");
  if (!post) {
    return NextResponse.json({ error: "Post not found" }, { status: 404, headers: CORS_HEADERS });
  }

  return NextResponse.json({ data: post }, { headers: CORS_HEADERS });
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}
