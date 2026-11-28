import { NextResponse } from "next/server";
import { resolveMobileStoreContext } from "@/lib/mobile/auth";
import { AppMarketService } from "@/lib/apps/service";
import { APP_LIST, getAppBySlug } from "@/lib/apps/registry";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const service = new AppMarketService(ctx.client);
    const installedMap = await service.getInstalledAppsMap(ctx.storeId);

    const apps = APP_LIST.map((app) => ({
      slug: app.slug,
      name: app.name,
      tagline: app.tagline,
      category: app.category,
      version: app.version,
      description: app.description,
      features: app.features,
      installation: installedMap[app.slug] || null,
      isInstalled: installedMap[app.slug]?.status === "installed",
    }));

    return NextResponse.json({ apps });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed loading apps" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json().catch(() => null);
    const slug = String(body?.slug || "").trim();
    const action = String(body?.action || "");
    if (!slug || !getAppBySlug(slug)) {
      return NextResponse.json({ error: "Unknown app slug" }, { status: 404 });
    }

    const service = new AppMarketService(ctx.client);
    if (action === "install") {
      const res = await service.installApp(ctx.storeId, slug, ctx.userId);
      return NextResponse.json(res, { status: res.success ? 200 : 400 });
    }
    if (action === "uninstall") {
      const res = await service.uninstallApp(ctx.storeId, slug, ctx.userId);
      return NextResponse.json(res, { status: res.success ? 200 : 400 });
    }
    if (action === "settings" && body?.settings && typeof body.settings === "object") {
      const res = await service.updateAppSettings(ctx.storeId, slug, body.settings, ctx.userId);
      return NextResponse.json(res, { status: res.success ? 200 : 400 });
    }

    return NextResponse.json({ error: "Invalid app action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "App Market action failed" }, { status: 500 });
  }
}
