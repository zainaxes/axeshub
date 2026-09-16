import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}

export async function POST(
  req: Request,
  props: { params: Promise<{ store: string }> }
) {
  const { store: storeSlug } = await props.params;

  const rateCheck = checkRateLimit(getClientIp(req), 120);
  if (!rateCheck.allowed) return rateCheck.response;

  const supabase = createAdminClient();

  const { data: store } = await supabase
    .from("stores")
    .select("id, name")
    .eq("slug", storeSlug)
    .single();

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  const {
    errorType = "runtime_exception",
    message = "Unknown error occurred",
    stackTrace = null,
    pageUrl = null,
    userAgent = null,
    severity: inputSeverity,
  } = body;

  // Determine severity
  let severity: "info" | "warning" | "critical" = "warning";
  if (inputSeverity === "critical" || errorType === "checkout_failure") {
    severity = "critical";
  } else if (inputSeverity === "info") {
    severity = "info";
  }

  // Insert error record
  const { error: insertErr } = await supabase.from("store_errors").insert({
    store_id: store ? store.id : null,
    store_slug: storeSlug,
    error_type: String(errorType).slice(0, 100),
    message: String(message).slice(0, 2000),
    stack_trace: stackTrace ? String(stackTrace).slice(0, 5000) : null,
    page_url: pageUrl ? String(pageUrl).slice(0, 1000) : null,
    user_agent: userAgent ? String(userAgent).slice(0, 500) : null,
    severity: severity,
    is_resolved: false,
  });

  if (insertErr) {
    console.error("Telemetry insert error:", insertErr);
  }

  // If critical, also create a store notification
  if (severity === "critical" && store) {
    await supabase.from("store_notifications").insert({
      store_id: store.id,
      title: `CRITICAL: ${errorType.toUpperCase()}`,
      message: `Failure reported on ${store.name}: ${String(message).slice(0, 150)}`,
      type: "system_error",
      link: "/dashboard/admin/errors",
      is_read: false,
    });
  }

  return NextResponse.json(
    { success: true },
    {
      status: 200,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store",
      },
    }
  );
}
