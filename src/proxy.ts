import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  let user: { id: string; email?: string } | null = null;
  if (supabaseUrl && supabaseAnonKey) {
    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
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
    });

    // Refresh session — important for Server Components
    const { data } = await supabase.auth.getUser();
    user = data.user;
  }

  const { pathname } = request.nextUrl;
  const hostHeader = request.headers.get("host")?.toLowerCase() || "";
  const host = hostHeader.split(":")[0];

  if (pathname === "/login.html") {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // ─── LOCAL DEV & PREVIEW DETECTION ───────────────────────────────────────────
  const isLocalDev =
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host.endsWith(".run.app") ||
    host.endsWith(".aistudio.google.com") ||
    host.endsWith(".googleusercontent.com") ||
    host.endsWith(".cloudworkstations.dev");

  // ─── CUSTOM DOMAIN & SUBDOMAIN TENANT RESOLUTION (Option B: Edge Router) ─────
  const configuredBaseDomain = (process.env.NEXT_PUBLIC_STORE_BASE_DOMAIN || "zainaxes.com").toLowerCase().trim();
  const rootHosts = new Set([
    "axeshub.zainaxes.com",
    "www.axeshub.zainaxes.com",
    configuredBaseDomain,
    `www.${configuredBaseDomain}`,
    "zianaxes.com",
    "www.zianaxes.com",
    "zainaxes.com",
    "www.zainaxes.com",
    "axeshub.com",
    "www.axeshub.com",
  ]);
  const isRootPlatformHost = rootHosts.has(host);

  const isConfiguredSubdomain =
    host.endsWith(`.${configuredBaseDomain}`) && !isRootPlatformHost;
  const isZianaxesSubdomain =
    host.endsWith(".zianaxes.com") && !isRootPlatformHost;
  const isZainaxesComSubdomain =
    host.endsWith(".zainaxes.com") && !isRootPlatformHost;

  const isTenantRequest =
    (isConfiguredSubdomain ||
      isZianaxesSubdomain ||
      isZainaxesComSubdomain ||
      (!isLocalDev && !isRootPlatformHost && !host.includes("vercel.app") && !host.includes("workers.dev"))) &&
    !pathname.startsWith("/api") &&
    !pathname.startsWith("/_next");

  if (isTenantRequest) {
    let tenantIdentifier = host;

    if (isConfiguredSubdomain) {
      tenantIdentifier = host.replace(`.${configuredBaseDomain}`, "").trim();
    } else if (isZianaxesSubdomain) {
      tenantIdentifier = host.replace(".zianaxes.com", "").trim();
    } else if (isZainaxesComSubdomain) {
      tenantIdentifier = host.replace(".zainaxes.com", "").trim();
    }

    const customUrl = request.nextUrl.clone();
    if (pathname === "/" || pathname === "") {
      customUrl.pathname = `/s/${tenantIdentifier}`;
    } else if (!pathname.startsWith("/s/")) {
      customUrl.pathname = `/s/${tenantIdentifier}${pathname}`;
    }

    const rewriteResponse = NextResponse.rewrite(customUrl);
    rewriteResponse.headers.set("x-axeshub-tenant-host", host);
    rewriteResponse.headers.set("x-axeshub-tenant-id", tenantIdentifier);
    rewriteResponse.headers.set("x-axeshub-routing-tier", "edge-isolated");
    return rewriteResponse;
  }

  // ─── ENGINE ROUTE GUARD (Production only) ────────────────────────────────────
  // Block internal platform-facing routes from unauthenticated public visitors on main domain.
  // Storefront routes (/s/...) are always public and accessible.
  const engineRoutes = [
    "/login",
    "/create-store",
    "/dashboard",
    "/builder",
  ];
  const isEngineRoute = engineRoutes.some(
    (r) => pathname === r || pathname.startsWith(r)
  );

  if (!isLocalDev && isEngineRoute && !pathname.startsWith("/s/")) {
    // If not local dev and visiting private admin tools, verify session
    if (!user && (pathname.startsWith("/dashboard") || pathname.startsWith("/builder"))) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      return NextResponse.redirect(url);
    }
  }

  // Redirect unauthenticated users away from dashboard and builder (applies in dev and prod)
  if (!user && (pathname.startsWith("/dashboard") || pathname.startsWith("/builder"))) {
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
    "/((?!_next/static|_next/image|favicon.ico|api/public|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|mp4|webm|riv|woff|woff2|ttf|otf)$).*)",
  ],
};
