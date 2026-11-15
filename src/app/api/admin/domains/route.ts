import { NextRequest, NextResponse } from "next/server";
import { getStoreAndClient } from "@/lib/current-store";
import {
  provisionWorkerDomain,
  removeWorkerDomain,
  listWorkerDomains,
} from "@/lib/cloudflare/domains";
import { BASE_STORE_DOMAIN } from "@/lib/cloudflare/client";

interface StoreThemeConfig {
  subdomain?: string;
  custom_domain?: string;
  is_published?: boolean;
  domain_status?: "active" | "pending" | "error";
  published_at?: string;
  [key: string]: any;
}

export async function GET() {
  try {
    const { storeId, client } = await getStoreAndClient();

    const { data: store, error } = await client
      .from("stores")
      .select("id, name, slug, theme_config")
      .eq("id", storeId)
      .single();

    if (error || !store) {
      return NextResponse.json(
        { success: false, error: "Store not found" },
        { status: 404 }
      );
    }

    const themeConfig = (store.theme_config || {}) as StoreThemeConfig;
    const defaultSubdomain = `${store.slug}.${BASE_STORE_DOMAIN}`;

    return NextResponse.json({
      success: true,
      store: {
        id: store.id,
        name: store.name,
        slug: store.slug,
        defaultSubdomain,
        activeSubdomain: themeConfig.subdomain || defaultSubdomain,
        customDomain: themeConfig.custom_domain || null,
        isPublished: Boolean(themeConfig.is_published),
        domainStatus: themeConfig.domain_status || "pending",
        publishedAt: themeConfig.published_at || null,
        liveUrl: themeConfig.custom_domain
          ? `https://${themeConfig.custom_domain}`
          : `https://${themeConfig.subdomain || defaultSubdomain}`,
        cnameTarget: `axeshub.${BASE_STORE_DOMAIN}`,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to retrieve store domains" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { storeId, client } = await getStoreAndClient();
    const body = await req.json();

    const domainType: "subdomain" | "custom" = body.domainType || "subdomain";
    const requestedDomain: string = (body.domain || "").trim().toLowerCase();

    const { data: store, error: storeError } = await client
      .from("stores")
      .select("id, name, slug, theme_config")
      .eq("id", storeId)
      .single();

    if (storeError || !store) {
      return NextResponse.json(
        { success: false, error: "Store not found" },
        { status: 404 }
      );
    }

    const currentConfig = (store.theme_config || {}) as StoreThemeConfig;
    let targetHostname = "";

    if (domainType === "subdomain") {
      let slugPart = requestedDomain
        ? requestedDomain.replace(`.${BASE_STORE_DOMAIN}`, "").trim()
        : store.slug;
      slugPart = slugPart.replace(/[^a-z0-9-]/g, "").toLowerCase();
      if (!slugPart) slugPart = store.slug;

      targetHostname = `${slugPart}.${BASE_STORE_DOMAIN}`;
    } else {
      if (!requestedDomain || !requestedDomain.includes(".")) {
        return NextResponse.json(
          { success: false, error: "Please enter a valid domain (e.g. store.yourbrand.com)" },
          { status: 400 }
        );
      }
      targetHostname = requestedDomain
        .replace(/^https?:\/\//, "")
        .replace(/\/.*$/, "")
        .trim();
    }

    // Provision domain in Cloudflare Workers Domains
    const cfResult = await provisionWorkerDomain({
      hostname: targetHostname,
    });

    if (!cfResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: cfResult.error || "Failed to register domain with Cloudflare Workers",
        },
        { status: 502 }
      );
    }

    // Update store theme_config in database
    const updatedConfig: StoreThemeConfig = {
      ...currentConfig,
      is_published: true,
      domain_status: "active",
      published_at: new Date().toISOString(),
    };

    if (domainType === "subdomain") {
      updatedConfig.subdomain = targetHostname;
    } else {
      updatedConfig.custom_domain = targetHostname;
    }

    const { error: updateError } = await client
      .from("stores")
      .update({ theme_config: updatedConfig })
      .eq("id", storeId);

    if (updateError) {
      return NextResponse.json(
        { success: false, error: updateError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Store successfully published live to ${targetHostname}`,
      liveUrl: `https://${targetHostname}`,
      hostname: targetHostname,
      domainType,
      isPublished: true,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to publish store domain" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { storeId, client } = await getStoreAndClient();
    const { searchParams } = new URL(req.url);
    const domain = searchParams.get("domain")?.trim().toLowerCase();

    if (!domain) {
      return NextResponse.json(
        { success: false, error: "Domain parameter is required" },
        { status: 400 }
      );
    }

    const { data: store, error: storeError } = await client
      .from("stores")
      .select("id, slug, theme_config")
      .eq("id", storeId)
      .single();

    if (storeError || !store) {
      return NextResponse.json(
        { success: false, error: "Store not found" },
        { status: 404 }
      );
    }

    // Remove from Cloudflare
    await removeWorkerDomain(domain);

    // Update database
    const currentConfig = (store.theme_config || {}) as StoreThemeConfig;
    const updatedConfig: StoreThemeConfig = { ...currentConfig };

    if (currentConfig.custom_domain?.toLowerCase() === domain) {
      delete updatedConfig.custom_domain;
    }
    if (currentConfig.subdomain?.toLowerCase() === domain) {
      updatedConfig.subdomain = `${store.slug}.${BASE_STORE_DOMAIN}`;
    }

    await client
      .from("stores")
      .update({ theme_config: updatedConfig })
      .eq("id", storeId);

    return NextResponse.json({
      success: true,
      message: `Domain ${domain} disconnected successfully`,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to disconnect domain" },
      { status: 500 }
    );
  }
}
