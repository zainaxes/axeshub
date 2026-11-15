import {
  getCloudflareApiToken,
  CLOUDFLARE_ACCOUNT_ID,
  CLOUDFLARE_ZONE_ID,
  CLOUDFLARE_WORKER_SERVICE,
  BASE_STORE_DOMAIN,
} from "./client";

export interface ProvisionDomainOptions {
  hostname: string;
  environment?: string;
}

export interface DomainProvisionResult {
  success: boolean;
  id?: string;
  hostname: string;
  service?: string;
  environment?: string;
  error?: string;
}

export interface DnsRecordInfo {
  type: string;
  name: string;
  value: string;
  status: "active" | "pending" | "unknown";
}

/**
 * List all Worker Custom Domains attached to this Cloudflare account
 */
export async function listWorkerDomains(): Promise<{
  success: boolean;
  domains: Array<{ id: string; hostname: string; service: string; environment: string }>;
  error?: string;
}> {
  const token = getCloudflareApiToken();
  if (!token) {
    return { success: false, domains: [], error: "Missing Cloudflare API Token or Wrangler OAuth credentials" };
  }

  try {
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/workers/domains`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      }
    );

    const data = await res.json();
    if (!res.ok || !data.success) {
      return {
        success: false,
        domains: [],
        error: data.errors?.[0]?.message || `HTTP ${res.status}: Failed to fetch domains`,
      };
    }

    return {
      success: true,
      domains: data.result || [],
    };
  } catch (err: any) {
    return { success: false, domains: [], error: err.message || "Network error fetching Cloudflare domains" };
  }
}

/**
 * Provision a worker custom domain in Cloudflare.
 * Supports both *.zainaxes.com subdomains and external custom domains.
 */
export async function provisionWorkerDomain({
  hostname,
  environment = "production",
}: ProvisionDomainOptions): Promise<DomainProvisionResult> {
  const token = getCloudflareApiToken();
  if (!token) {
    return {
      success: false,
      hostname,
      error: "Missing Cloudflare API Credentials. Please log in via wrangler or provide CLOUDFLARE_API_TOKEN.",
    };
  }

  const cleanHostname = hostname.toLowerCase().trim();

  // If it's on zainaxes.com zone, provide zone_id and zone_name
  const isZainaxesZone = cleanHostname.endsWith(BASE_STORE_DOMAIN);
  const payload: any = {
    account_id: CLOUDFLARE_ACCOUNT_ID,
    environment,
    hostname: cleanHostname,
    service: CLOUDFLARE_WORKER_SERVICE,
  };

  if (isZainaxesZone) {
    payload.zone_id = CLOUDFLARE_ZONE_ID;
  }

  try {
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/workers/domains`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    const data = await res.json();

    if (!res.ok || !data.success) {
      // If error indicates already exists, try to get existing domain record
      const errorMsg = data.errors?.[0]?.message || `Cloudflare API error (${res.status})`;
      if (errorMsg.toLowerCase().includes("already exists") || errorMsg.toLowerCase().includes("duplicate")) {
        return {
          success: true,
          hostname: cleanHostname,
          service: CLOUDFLARE_WORKER_SERVICE,
          environment,
        };
      }

      return {
        success: false,
        hostname: cleanHostname,
        error: errorMsg,
      };
    }

    return {
      success: true,
      id: data.result?.id,
      hostname: data.result?.hostname || cleanHostname,
      service: data.result?.service || CLOUDFLARE_WORKER_SERVICE,
      environment: data.result?.environment || environment,
    };
  } catch (err: any) {
    return {
      success: false,
      hostname: cleanHostname,
      error: err.message || "Network error provisioning Cloudflare domain",
    };
  }
}

/**
 * Remove a worker custom domain from Cloudflare
 */
export async function removeWorkerDomain(domainIdOrHostname: string): Promise<{ success: boolean; error?: string }> {
  const token = getCloudflareApiToken();
  if (!token) {
    return { success: false, error: "Missing Cloudflare API Token" };
  }

  try {
    // If domainIdOrHostname is a hostname, find its id first
    let idToDelete = domainIdOrHostname;
    if (domainIdOrHostname.includes(".")) {
      const list = await listWorkerDomains();
      const match = list.domains.find(
        (d) => d.hostname.toLowerCase() === domainIdOrHostname.toLowerCase()
      );
      if (match) {
        idToDelete = match.id;
      } else {
        // If not found in workers domains, it might have already been removed
        return { success: true };
      }
    }

    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/workers/domains/${idToDelete}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      }
    );

    const data = await res.json();
    if (!res.ok && res.status !== 404) {
      return {
        success: false,
        error: data.errors?.[0]?.message || `Failed to remove domain (${res.status})`,
      };
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to remove domain" };
  }
}
