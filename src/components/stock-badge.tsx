import { LOW_STOCK_THRESHOLD } from "@/lib/constants";

interface StockBadgeProps {
  quantity: number;
  trackingEnabled: boolean;
}

export function StockBadge({ quantity, trackingEnabled }: StockBadgeProps) {
  if (!trackingEnabled) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 text-xs font-mono text-[#737373] bg-white border border-[#E5E5E5]">
        Not tracked
      </span>
    );
  }

  if (quantity === 0) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 text-xs font-mono font-medium bg-black text-white border border-black tabular-nums">
        Out of stock
      </span>
    );
  }

  if (quantity <= LOW_STOCK_THRESHOLD) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 text-xs font-mono font-medium bg-white text-black border border-black tabular-nums">
        Low stock ({quantity})
      </span>
    );
  }

  return (
    <span className="inline-flex items-center px-2 py-0.5 text-xs font-mono font-medium bg-[#F5F5F5] text-black border border-[#E5E5E5] tabular-nums">
      In stock ({quantity})
    </span>
  );
}
