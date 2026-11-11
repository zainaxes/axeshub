export const STORE_BASE_DOMAIN =
  (process.env.NEXT_PUBLIC_STORE_BASE_DOMAIN || "zainaxes.com").toLowerCase().trim();

export interface SubdomainProvisionResult {
  provisioned: boolean;
  mode: "wildcard" | "direct" | "unconfigured";
  domain: string;
  reason?: string;
}

/**
 * Ensures the created store's subdomain is live on Cloudflare DNS when
 * CLOUDFLARE_API_TOKEN + CLOUDFLARE_ZONE_ID + STORE_ORIGIN_TARGET are configured.
 * Supports either wildcard (*.domain.com) or per-store CNAME records.
 */
export async function provisionStoreSubdomain(
  slug: string
): Promise<SubdomainProvisionResult> {
  const domain = `${slug}.${STORE_BASE_DOMAIN}`;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  const zoneId = process.env.CLOUDFLARE_ZONE_ID;
  const originTarget = process.env.STORE_ORIGIN_TARGET;

  if (!apiToken || !zoneId || !originTarget) {
    return {
      provisioned: false,
      mode: "unconfigured",
      domain,
      reason:
        "Missing CLOUDFLARE_API_TOKEN, CLOUDFLARE_ZONE_ID, or STORE_ORIGIN_TARGET in server environment.",
    };
  }

  try {
    // 1. Check if wildcard record already covers all subdomains
    const wildcardName = `*.${STORE_BASE_DOMAIN}`;
    const listRes = await fetch(
      `https://api.cloudflare.com/client/v4/zones/${encodeURIComponent(zoneId)}/dns_records?name=${encodeURIComponent(wildcardName)}`,
      {
        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }
    );

    if (listRes.ok) {
      const listJson = (await listRes.json()) as {
        success?: boolean;
        result?: Array<{ id: string; name: string }>;
      };
      if (listJson.success && Array.isArray(listJson.result) && listJson.result.length > 0) {
        return { provisioned: true, mode: "wildcard", domain };
      }
    }

    // 2. Otherwise ensure a direct CNAME record for <slug>.<baseDomain>
    const existingRes = await fetch(
      `https://api.cloudflare.com/client/v4/zones/${encodeURIComponent(zoneId)}/dns_records?name=${encodeURIComponent(domain)}`,
      {
        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }
    );
    if (existingRes.ok) {
      const existingJson = (await existingRes.json()) as {
        success?: boolean;
        result?: Array<{ id: string }>;
      };
      if (existingJson.success && Array.isArray(existingJson.result) && existingJson.result.length > 0) {
        return { provisioned: true, mode: "direct", domain };
      }
    }

    const createRes = await fetch(
      `https://api.cloudflare.com/client/v4/zones/${encodeURIComponent(zoneId)}/dns_records`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          type: "CNAME",
          name: domain,
          content: originTarget,
          proxied: true,
          ttl: 1,
        }),
      }
    );

    const createJson = (await createRes.json().catch(() => ({}))) as {
      success?: boolean;
      errors?: Array<{ message?: string }>;
    };

    if (!createRes.ok || !createJson.success) {
      return {
        provisioned: false,
        mode: "direct",
        domain,
        reason: createJson.errors?.[0]?.message || `Cloudflare HTTP ${createRes.status}`,
      };
    }

    return { provisioned: true, mode: "direct", domain };
  } catch (err) {
    return {
      provisioned: false,
      mode: "direct",
      domain,
      reason: err instanceof Error ? err.message : "Cloudflare DNS API call failed.",
    };
  }
}
