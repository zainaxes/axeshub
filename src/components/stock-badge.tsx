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
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-[#fef2f2] text-[#991b1b] border border-[#fecaca] tabular-nums">
        Out of stock
      </span>
    );
  }

  if (quantity <= LOW_STOCK_THRESHOLD) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-[#fef3c7] text-[#92400e] border border-[#fde68a] tabular-nums">
        Low stock ({quantity})
      </span>
    );
  }

  return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-[#fef2f2] text-[#991b1b] border border-[#fecaca] tabular-nums">
      In stock ({quantity})
    </span>
  );
}
