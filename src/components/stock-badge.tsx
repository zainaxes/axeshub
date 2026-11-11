import { LOW_STOCK_THRESHOLD } from "@/lib/constants";

interface StockBadgeProps {
  quantity: number;
  trackingEnabled: boolean;
}

export function StockBadge({ quantity, trackingEnabled }: StockBadgeProps) {
  if (!trackingEnabled) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-normal text-[#3d3745] bg-[#bbb4c4] border border-[#a59cb0]">
        Not tracked
      </span>
    );
  }

  if (quantity === 0) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-[#dfc5cc] text-[#7f1d1d] border border-[#b98390] tabular-nums">
        Out of stock
      </span>
    );
  }

  if (quantity <= LOW_STOCK_THRESHOLD) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-[#c1d3c1] text-[#1e3f20] border border-[#87a987] tabular-nums">
        Low stock ({quantity})
      </span>
    );
  }

  return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-[#dfc5cc] text-[#7f1d1d] border border-[#b98390] tabular-nums">
      In stock ({quantity})
    </span>
  );
}
