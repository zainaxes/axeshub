import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Refresh session — important for Server Components
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const host = request.headers.get("host")?.toLowerCase() || "";

  // ─── LOCAL DEV DETECTION ─────────────────────────────────────────────────────
  // Only localhost / 127.0.0.1 get unrestricted engine access.
  const isLocalDev =
    host.includes("localhost") || host.includes("127.0.0.1");

  // ─── ENGINE ROUTE GUARD (Production only) ────────────────────────────────────
  // Block all engine-facing routes from public visitors when not in local dev.
  // This ensures the live website is purely a marketing/early-access site.
  const engineRoutes = [
    "/login",
    "/create-store",
    "/dashboard",
    "/builder",
    "/s/",
    "/shopify-preview",
  ];
  const isEngineRoute = engineRoutes.some(
    (r) => pathname === r || pathname.startsWith(r)
  );

  if (!isLocalDev && isEngineRoute) {
    // Redirect public visitors to the marketing homepage
    const url = request.nextUrl.clone();
    url.pathname = "/index.html";
    return NextResponse.redirect(url);
  }

  // Redirect unauthenticated users away from dashboard (applies in dev)
  if (!user && pathname.startsWith("/dashboard")) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // Redirect authenticated users away from login
  if (user && pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  // Custom Domain & Subdomain Tenant Resolution (Option B: Cloudflare for SaaS)
  const isAppHost =
    isLocalDev ||
    host.includes("zainaxes.studio") ||
    host.includes("vercel.app");

  // If request arrives from a merchant's custom domain (e.g., shop.fashionest.com)
  if (
    !isAppHost &&
    !pathname.startsWith("/api") &&
    !pathname.startsWith("/_next")
  ) {
    const customUrl = request.nextUrl.clone();
    // Route root or paths seamlessly to the merchant's storefront renderer
    if (pathname === "/" || pathname === "") {
      customUrl.pathname = `/s/${host}`;
    } else if (!pathname.startsWith("/s/")) {
      customUrl.pathname = `/s/${host}${pathname}`;
    }
    return NextResponse.rewrite(customUrl);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico
     * - public API routes
     * - static assets (svg, png, jpg, etc.)
     */
    "/((?!_next/static|_next/image|favicon.ico|api/public|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
