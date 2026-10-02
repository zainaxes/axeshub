import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawSlug = searchParams.get("slug") || "";

    const slug = rawSlug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "");

    if (!slug || slug.length < 2) {
      return NextResponse.json({
        available: false,
        slug,
        reason: "Slug must be at least 2 characters long."
      });
    }

    // Reserved slugs
    const reserved = [
      "admin", "api", "dashboard", "login", "signup", "create-store",
      "settings", "builder", "s", "store", "stores", "auth", "master"
    ];

    if (reserved.includes(slug)) {
      return NextResponse.json({
        available: false,
        slug,
        reason: `'${slug}' is a reserved system address. Please choose another.`
      });
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("stores")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { available: false, slug, error: error.message },
        { status: 500 }
      );
    }

    const available = !data;

    return NextResponse.json({
      available,
      slug,
      reason: available ? "Domain slug is available!" : "This store slug is already taken."
    });
  } catch (err: any) {
    return NextResponse.json(
      { available: false, error: err.message || "Failed to check slug" },
      { status: 500 }
    );
  }
}
