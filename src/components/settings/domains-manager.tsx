"use client";

import { useState, useEffect } from "react";
import {
  Globe,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Copy,
  Check,
  RefreshCw,
  Sparkles,
  Shield,
  Trash2,
  Server,
} from "lucide-react";

interface DomainState {
  id: string;
  name: string;
  slug: string;
  defaultSubdomain: string;
  activeSubdomain: string;
  customDomain: string | null;
  isPublished: boolean;
  domainStatus: "active" | "pending" | "error";
  publishedAt: string | null;
  liveUrl: string;
  cnameTarget: string;
}

export function DomainsManager() {
  const [data, setData] = useState<DomainState | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedTab, setSelectedTab] = useState<"subdomain" | "custom">("subdomain");
  const [subdomainInput, setSubdomainInput] = useState("");
  const [customDomainInput, setCustomDomainInput] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fetchDomains = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await fetch("/api/admin/domains");
      const json = await res.json();
      if (json.success && json.store) {
        setData(json.store);
        const subSlug = json.store.activeSubdomain
          ? json.store.activeSubdomain.split(".")[0]
          : json.store.slug;
        setSubdomainInput(subSlug);
        setCustomDomainInput(json.store.customDomain || "");
      } else {
        setErrorMsg(json.error || "Unable to load domain information");
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to connect to domain service");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDomains();
  }, []);

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  const handlePublish = async (type: "subdomain" | "custom") => {
    try {
      setSubmitting(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      const domain = type === "subdomain" ? subdomainInput : customDomainInput;
      const res = await fetch("/api/admin/domains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          domainType: type,
          domain,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to publish domain");
      }

      setSuccessMsg(json.message || "Domain registered and published successfully!");
      await fetchDomains();
    } catch (err: any) {
      setErrorMsg(err.message || "An unexpected error occurred");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDisconnect = async (domain: string) => {
    if (!confirm(`Are you sure you want to disconnect ${domain}?`)) return;
    try {
      setSubmitting(true);
      setErrorMsg(null);
      const res = await fetch(`/api/admin/domains?domain=${encodeURIComponent(domain)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to disconnect domain");
      }
      setSuccessMsg(`Domain ${domain} removed`);
      await fetchDomains();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to disconnect domain");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-[#E5E5E5] rounded-xl p-8 flex items-center justify-center gap-3 text-sm text-[#737373]">
        <RefreshCw className="w-4 h-4 animate-spin text-[#000000]" />
        Loading domain configurations...
      </div>
    );
  }

  const liveUrl = data?.liveUrl || (data?.slug ? `https://${data.slug}.zainaxes.com` : "#");
  const isPublished = data?.isPublished;

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      <div className="bg-white border border-[#E5E5E5] rounded-xl p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`p-2.5 rounded-lg border ${
                isPublished
                  ? "bg-[#F5F5F5] border-[#E5E5E5] text-black"
                  : "bg-[#FFFFFF] border-black/15 text-[#737373]"
              }`}
            >
              <Globe className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-sm text-[#000000]">
                  Worldwide Storefront Status:
                </h3>
                {isPublished ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F5F5F5] text-black border border-[#E5E5E5]">
                    <CheckCircle2 className="w-3 h-3" /> Live Worldwide
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#FFFFFF] text-[#737373] border border-black/15">
                    <AlertCircle className="w-3 h-3" /> Setup Needed
                  </span>
                )}
              </div>
              <p className="text-xs text-[#737373] mt-1">
                {isPublished
                  ? "Your store is globally routed via Cloudflare edge and ready for worldwide visitors."
                  : "Choose a free .zainaxes.com subdomain or connect your own domain to make your storefront live worldwide."}
              </p>
            </div>
          </div>

          {isPublished && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopy(liveUrl, "live-banner")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#FFFFFF] border border-black/15 text-xs text-[#000000] font-medium transition-colors"
              >
                {copied === "live-banner" ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                Copy Link
              </button>
              <a
                href={liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#000000] hover:bg-[#000000] text-white text-xs font-medium shadow-sm transition-colors"
              >
                <span>Visit Live Store</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mt-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}
      </div>

      {/* Tabs for Domain Selection */}
      <div className="bg-white border border-[#E5E5E5] rounded-xl overflow-hidden shadow-sm">
        <div className="flex border-b border-[#E5E5E5] bg-[#FAFAFA]">
          <button
            type="button"
            onClick={() => setSelectedTab("subdomain")}
            className={`flex-1 py-3 px-4 text-xs font-medium text-center transition-colors border-r border-[#E5E5E5] cursor-pointer ${
              selectedTab === "subdomain"
                ? "bg-white text-[#000000] font-semibold border-b-2 border-b-[#000000]"
                : "text-[#737373] hover:text-[#000000] hover:bg-[#F5F5F5]"
            }`}
          >
            Option 1: Free .zainaxes.com Domain (Instant)
          </button>
          <button
            type="button"
            onClick={() => setSelectedTab("custom")}
            className={`flex-1 py-3 px-4 text-xs font-medium text-center transition-colors cursor-pointer ${
              selectedTab === "custom"
                ? "bg-white text-[#000000] font-semibold border-b-2 border-b-[#000000]"
                : "text-[#737373] hover:text-[#000000] hover:bg-[#F5F5F5]"
            }`}
          >
            Option 2: Connect Custom Domain (Own DNS)
          </button>
        </div>

        <div className="p-6">
          {selectedTab === "subdomain" ? (
            <div className="space-y-4">
              <div>
                <h4 className="text-sm font-semibold text-[#000000]">
                  Free Subdomain Included with Your Store
                </h4>
                <p className="text-xs text-[#737373] mt-0.5">
                  Your store is provisioned with automatic SSL and global CDN edge routing immediately.
                </p>
              </div>

              <div className="max-w-md space-y-2">
                <label className="text-xs font-medium text-[#000000] block">
                  Store Subdomain
                </label>
                <div className="flex rounded-lg border border-black/15 bg-[#FFFFFF] overflow-hidden focus-within:ring-2 focus-within:ring-black">
                  <input
                    type="text"
                    value={subdomainInput}
                    onChange={(e) => setSubdomainInput(e.target.value)}
                    placeholder="mybrand"
                    className="flex-1 bg-transparent px-3 py-2 text-xs text-[#000000] focus:outline-none"
                  />
                  <span className="bg-white border-l border-black/15 px-3 py-2 text-xs font-mono text-[#737373] select-none flex items-center">
                    .zainaxes.com
                  </span>
                </div>
                <p className="text-[11px] text-[#737373]">
                  Preview: <span className="font-mono text-[#000000]">https://{subdomainInput || "your-brand"}.zainaxes.com</span>
                </p>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  disabled={submitting || !subdomainInput}
                  onClick={() => handlePublish("subdomain")}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#000000] hover:bg-[#000000] text-white text-xs font-medium shadow-sm transition-colors disabled:opacity-50"
                >
                  {submitting ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {isPublished ? "Update & Re-Publish Subdomain" : "Publish Live on .zainaxes.com"}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <h4 className="text-sm font-semibold text-[#000000]">
                  Connect Your Own Custom Domain
                </h4>
                <p className="text-xs text-[#737373] mt-0.5">
                  Use your own brand domain (e.g. <span className="font-mono">store.yourbrand.com</span> or <span className="font-mono">shop.xyz</span>) from any DNS provider (GoDaddy, Namecheap, Cloudflare, Route53, etc.).
                </p>
              </div>

              <div className="max-w-md space-y-2">
                <label className="text-xs font-medium text-[#000000] block">
                  Your Domain or Subdomain
                </label>
                <input
                  type="text"
                  value={customDomainInput}
                  onChange={(e) => setCustomDomainInput(e.target.value)}
                  placeholder="store.mybrand.com"
                  className="w-full rounded-lg border border-black/15 bg-[#FFFFFF] px-3 py-2 text-xs text-[#000000] focus:outline-none focus:ring-2 focus:ring-black"
                />
              </div>

              {/* DNS Instructions Card */}
              <div className="p-4 rounded-xl bg-white border border-black/15 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#000000]">
                  <Server className="w-4 h-4" />
                  <span>Required DNS Configuration at your registrar:</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border border-black/15 rounded-lg overflow-hidden bg-[#FFFFFF]">
                    <thead>
                      <tr className="bg-[#F5F5F5] border-b border-[#E5E5E5] text-[#737373]">
                        <th className="py-2 px-3 font-medium">Type</th>
                        <th className="py-2 px-3 font-medium">Host / Name</th>
                        <th className="py-2 px-3 font-medium">Points to / Value</th>
                        <th className="py-2 px-3 font-medium">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b border-black/10">
                        <td className="py-2 px-3 font-mono font-semibold">CNAME</td>
                        <td className="py-2 px-3 font-mono">
                          {customDomainInput
                            ? customDomainInput.split(".")[0] === customDomainInput
                              ? "@"
                              : customDomainInput.split(".")[0]
                            : "store"}
                        </td>
                        <td className="py-2 px-3 font-mono text-[#000000]">
                          axeshub.zainaxes.com
                        </td>
                        <td className="py-2 px-3">
                          <button
                            type="button"
                            onClick={() => handleCopy("axeshub.zainaxes.com", "cname")}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#737373] hover:text-[#000000]"
                          >
                            {copied === "cname" ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                            Copy
                          </button>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p className="text-[11px] text-[#737373] leading-relaxed">
                  Tip: If using an apex domain (e.g. <span className="font-mono">yourbrand.com</span> without a subdomain), configure CNAME flattening or an ALIAS record to <span className="font-mono">axeshub.zainaxes.com</span>.
                </p>
              </div>

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  disabled={submitting || !customDomainInput}
                  onClick={() => handlePublish("custom")}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#000000] hover:bg-[#000000] text-white text-xs font-medium shadow-sm transition-colors disabled:opacity-50"
                >
                  {submitting ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Shield className="w-3.5 h-3.5" />
                  )}
                  Connect & Verify Custom Domain
                </button>

                {data?.customDomain && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDisconnect(data.customDomain!)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-medium transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Disconnect {data.customDomain}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
