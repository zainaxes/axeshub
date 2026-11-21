"use client";

import { useState } from "react";
import { ExternalLink, Globe } from "lucide-react";
import { PublishStoreModal } from "@/components/storefront/PublishStoreModal";

interface DashboardLiveButtonProps {
  storeSlug: string;
  isPublished?: boolean;
  liveUrl?: string;
}

export function DashboardLiveButton({
  storeSlug,
  isPublished = false,
  liveUrl,
}: DashboardLiveButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [published, setPublished] = useState(isPublished);
  const [url, setUrl] = useState(liveUrl || `https://${storeSlug}.zainaxes.com`);

  const handleClick = (e: React.MouseEvent) => {
    if (!published) {
      e.preventDefault();
      setIsOpen(true);
    }
  };

  return (
    <>
      <a
        href={url}
        onClick={handleClick}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 h-8.5 px-3 border border-[#E5E5E5] bg-white hover:bg-[#F5F5F5] text-xs font-medium text-black transition-colors"
      >
        <Globe className="w-3.5 h-3.5 text-black stroke-[1.5]" />
        <span>{published ? "View live store" : "Publish live store"}</span>
        <ExternalLink className="w-3 h-3 text-[#737373] stroke-[1.5]" />
      </a>

      <PublishStoreModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        storeSlug={storeSlug}
        onPublished={(newUrl) => {
          setPublished(true);
          setUrl(newUrl);
          window.open(newUrl, "_blank");
        }}
      />
    </>
  );
}
