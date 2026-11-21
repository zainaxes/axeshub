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
  X,
  Server,
  Shield,
  ArrowRight,
} from "lucide-react";

interface PublishStoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  storeSlug: string;
  onPublished?: (liveUrl: string) => void;
}

export function PublishStoreModal({
  isOpen,
  onClose,
  storeSlug,
  onPublished,
}: PublishStoreModalProps) {
  const [selectedOption, setSelectedOption] = useState<"subdomain" | "custom">("subdomain");
  const [subdomainInput, setSubdomainInput] = useState(storeSlug || "");
  const [customDomainInput, setCustomDomainInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [isAlreadyPublished, setIsAlreadyPublished] = useState(false);
  const [currentLiveUrl, setCurrentLiveUrl] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    async function loadDomainInfo() {
      try {
        setInitialLoading(true);
        setErrorMsg(null);
        const res = await fetch("/api/admin/domains");
        const json = await res.json();
        if (json.success && json.store && isMounted) {
          const store = json.store;
          setIsAlreadyPublished(Boolean(store.isPublished));
          setCurrentLiveUrl(store.liveUrl || `https://${store.slug}.zainaxes.com`);
          const subSlug = store.activeSubdomain
            ? store.activeSubdomain.split(".")[0]
            : store.slug;
          setSubdomainInput(subSlug);
          if (store.customDomain) {
            setCustomDomainInput(store.customDomain);
            setSelectedOption("custom");
          }
        }
      } catch (err: any) {
        if (isMounted) setErrorMsg(err.message || "Failed to load domains");
      } finally {
        if (isMounted) setInitialLoading(false);
      }
    }

    loadDomainInfo();
    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  const handlePublish = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      const domain = selectedOption === "subdomain" ? subdomainInput : customDomainInput;
      const res = await fetch("/api/admin/domains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          domainType: selectedOption,
          domain,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to publish store");
      }

      const live = json.liveUrl || `https://${json.hostname}`;
      setIsAlreadyPublished(true);
      setCurrentLiveUrl(live);
      setSuccessMsg(`Store successfully published to ${live}!`);
      if (onPublished) {
        onPublished(live);
      }
    } catch (err: any) {
      setErrorMsg(err.message || "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl rounded-2xl bg-white border border-[#E5E5E5] shadow-2xl overflow-hidden text-[#000000]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E5E5] bg-white">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] text-black">
              <Globe className="w-5 h-5 stroke-[1.75]" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#000000]">
                {isAlreadyPublished ? "Store Is Live Worldwide" : "Publish Live Store Worldwide"}
              </h2>
              <p className="text-[11px] text-[#737373]">
                {isAlreadyPublished
                  ? "Manage your live domain or switch between free and custom domains."
                  : "Complete your store domain setup so anyone worldwide can access it."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#737373] hover:text-[#000000] hover:bg-[#F5F5F5] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {initialLoading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-xs text-[#737373]">
              <RefreshCw className="w-5 h-5 animate-spin text-[#000000]" />
              <span>Verifying domain connectivity...</span>
            </div>
          ) : (
            <>
              {/* If already published, show prominent Live badge & link */}
              {isAlreadyPublished && (
                <div className="p-4 rounded-xl bg-[#FAFAFA] border border-[#E5E5E5] text-black flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
                    <div>
                      <p className="text-xs font-semibold">Worldwide Edge Routing Active</p>
                      <a
                        href={currentLiveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-mono underline hover:opacity-80 block truncate max-w-[280px] sm:max-w-md text-[#000000]"
                      >
                        {currentLiveUrl}
                      </a>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopy(currentLiveUrl, "modal-live")}
                      className="p-2 rounded-lg bg-white border border-[#E5E5E5] hover:bg-[#F5F5F5] text-xs font-medium text-black transition-colors"
                      title="Copy URL"
                    >
                      {copied === "modal-live" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                    <a
                      href={currentLiveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#000000] hover:bg-black/90 text-white text-xs font-medium shadow-sm transition-colors"
                    >
                      <span>Open</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              )}

              {/* Option Selector */}
              <div className="space-y-3">
                <label className="text-xs font-semibold text-[#000000] uppercase tracking-wider block">
                  Select Domain Type
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedOption("subdomain")}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                      selectedOption === "subdomain"
                        ? "bg-white border-[#000000] ring-1 ring-black shadow-sm"
                        : "bg-[#FAFAFA] border-[#E5E5E5] hover:bg-white hover:border-black"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold text-[#000000]">Free .zainaxes.com</span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                        Instant
                      </span>
                    </div>
                    <p className="text-[11px] text-[#737373] leading-snug">
                      No DNS setup required. Free SSL and Cloudflare routing immediately.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedOption("custom")}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                      selectedOption === "custom"
                        ? "bg-white border-[#000000] ring-1 ring-black shadow-sm"
                        : "bg-[#FAFAFA] border-[#E5E5E5] hover:bg-white hover:border-black"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold text-[#000000]">Custom Domain</span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-white text-[#737373] border border-[#E5E5E5]">
                        Own DNS
                      </span>
                    </div>
                    <p className="text-[11px] text-[#737373] leading-snug">
                      Connect your own brand domain (e.g. store.yourbrand.com).
                    </p>
                  </button>
                </div>
              </div>

              {/* Input Forms */}
              {selectedOption === "subdomain" ? (
                <div className="space-y-2 p-4 rounded-xl bg-white border border-[#E5E5E5]">
                  <label className="text-xs font-medium text-[#000000] block">
                    Choose Your Store Subdomain
                  </label>
                  <div className="flex rounded-lg border border-[#E5E5E5] bg-white overflow-hidden focus-within:ring-1 focus-within:ring-black">
                    <input
                      type="text"
                      value={subdomainInput}
                      onChange={(e) => setSubdomainInput(e.target.value)}
                      placeholder="brand"
                      className="flex-1 bg-transparent px-3 py-2 text-xs text-[#000000] focus:outline-none"
                    />
                    <span className="bg-[#FAFAFA] border-l border-[#E5E5E5] px-3 py-2 text-xs font-mono text-[#737373] select-none flex items-center">
                      .zainaxes.com
                    </span>
                  </div>
                  <p className="text-[11px] text-[#737373]">
                    Worldwide URL: <span className="font-mono text-[#000000]">https://{subdomainInput || storeSlug}.zainaxes.com</span>
                  </p>
                </div>
              ) : (
                <div className="space-y-3 p-4 rounded-xl bg-white border border-[#E5E5E5]">
                  <label className="text-xs font-medium text-[#000000] block">
                    Your Custom Domain Name
                  </label>
                  <input
                    type="text"
                    value={customDomainInput}
                    onChange={(e) => setCustomDomainInput(e.target.value)}
                    placeholder="store.mybrand.com"
                    className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-xs text-[#000000] focus:outline-none focus:ring-1 focus:ring-black"
                  />
                  <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] text-[11px] text-[#737373] space-y-1.5">
                    <div className="flex items-center gap-1.5 font-semibold text-[#000000]">
                      <Server className="w-3.5 h-3.5" />
                      <span>DNS CNAME Record:</span>
                    </div>
                    <p>
                      Add a <span className="font-mono font-semibold">CNAME</span> record at your DNS provider pointing to:
                    </p>
                    <div className="flex items-center justify-between p-2 rounded bg-white border border-[#E5E5E5] font-mono text-xs text-[#000000]">
                      <span>axeshub.zainaxes.com</span>
                      <button
                        type="button"
                        onClick={() => handleCopy("axeshub.zainaxes.com", "cname-modal")}
                        className="text-[11px] text-[#737373] hover:text-[#000000] cursor-pointer"
                      >
                        {copied === "cname-modal" ? "Copied" : "Copy"}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-[#E5E5E5] bg-[#FAFAFA]">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg border border-[#E5E5E5] bg-white hover:bg-[#F5F5F5] text-xs font-medium text-[#737373] transition-colors cursor-pointer"
          >
            {isAlreadyPublished ? "Done" : "Cancel"}
          </button>

          <button
            type="button"
            disabled={
              loading ||
              initialLoading ||
              (selectedOption === "subdomain" && !subdomainInput) ||
              (selectedOption === "custom" && !customDomainInput)
            }
            onClick={handlePublish}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#000000] hover:bg-neutral-800 text-white text-xs font-medium shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            )}
            <span>{isAlreadyPublished ? "Update Live Domain" : "Publish Live Store Worldwide"}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
