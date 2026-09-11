import { LOW_STOCK_THRESHOLD } from "@/lib/constants";

interface StockBadgeProps {
  quantity: number;
  trackingEnabled: boolean;
}

export function StockBadge({ quantity, trackingEnabled }: StockBadgeProps) {
  if (!trackingEnabled) {
    return (
      <span className="text-xs text-muted-foreground">Not tracked</span>
    );
  }

  if (quantity === 0) {
    return (
      <span className="text-xs px-2 py-0.5 rounded-full bg-red-50 text-red-700 font-medium">
        Out of stock
      </span>
    );
  }

  if (quantity <= LOW_STOCK_THRESHOLD) {
    return (
      <span className="text-xs px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-medium">
        Low stock ({quantity})
      </span>
    );
  }

  return (
    <span className="text-xs px-2 py-0.5 rounded-full bg-green-50 text-green-700 font-medium">
      In stock ({quantity})
    </span>
  );
}
