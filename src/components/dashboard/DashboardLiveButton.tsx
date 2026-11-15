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
        className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#d6d1dc] border border-black/15 hover:bg-[#bbb4c4] text-xs font-medium text-[#000000] transition-colors"
      >
        <Globe className="w-3.5 h-3.5 text-[#1e3f20] stroke-[1.5]" />
        <span>{published ? "View live store" : "Publish live store"}</span>
        <ExternalLink className="w-3.5 h-3.5 text-[#3d3745] stroke-[1.5]" />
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
