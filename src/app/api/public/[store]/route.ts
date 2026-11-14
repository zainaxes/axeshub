import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";
import type { PublicStore } from "@/lib/types";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sanitizePublicThemeConfig } from "@/lib/agent/security/public-sanitizer";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  props: { params: Promise<{ store: string }> }
) {
  const { store: storeSlug } = await props.params;

  // Rate limit: 60 requests per minute per IP
  const rateCheck = checkRateLimit(getClientIp(_req), 60);
  if (!rateCheck.allowed) return rateCheck.response;

  const supabase = createAdminClient();

  const { data: store, error } = await supabase
    .from("stores")
    .select("name, slug, whatsapp_number, instagram_url, contact_number, theme_config")
    .eq("slug", storeSlug)
    .single();

  if (error || !store) {
    return NextResponse.json(
      { error: "Store not found" },
      { status: 404 }
    );
  }

  const publicStore: PublicStore = {
    name: store.name,
    slug: store.slug,
    whatsappNumber: store.whatsapp_number,
    instagramUrl: store.instagram_url,
    contactNumber: store.contact_number,
    themeConfig: sanitizePublicThemeConfig((store as any).theme_config) as PublicStore["themeConfig"],
  };

  return NextResponse.json(
    { data: publicStore },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        "Access-Control-Allow-Origin": "*",
      },
    }
  );
}
