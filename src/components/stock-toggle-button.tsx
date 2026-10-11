"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toggleProductStock } from "@/app/dashboard/products/actions";

interface StockToggleButtonProps {
  productId: string;
  quantity: number;
  trackingEnabled: boolean;
}

export function StockToggleButton({
  productId,
  quantity: initialQuantity,
  trackingEnabled,
}: StockToggleButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [currentQty, setCurrentQty] = useState(initialQuantity);

  if (!trackingEnabled) {
    return (
      <span className="text-xs text-muted-foreground px-2 py-0.5 rounded-full bg-muted">
        Not tracked
      </span>
    );
  }

  const isInStock = currentQty > 0;

  async function handleToggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();

    startTransition(async () => {
      // Optimistic update
      const prevQty = currentQty;
      setCurrentQty(isInStock ? 0 : 20);

      const res = await toggleProductStock(productId);
      if (res.success && typeof res.stockQuantity === "number") {
        setCurrentQty(res.stockQuantity);
        router.refresh();
      } else {
        // Rollback on failure
        setCurrentQty(prevQty);
      }
    });
  }

  if (isInStock) {
    return (
      <button
        type="button"
        onClick={handleToggle}
        disabled={isPending}
        title="Click to mark this item Out of Stock"
        className="group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#e9e9e0] text-black hover:bg-[#e9e9e0]/80 border border-border transition-all cursor-pointer shadow-xs disabled:opacity-60 disabled:cursor-not-allowed select-none"
      >
        <span className="relative flex h-2 w-2">
          <span className="relative inline-flex rounded-full h-2 w-2 bg-black"></span>
        </span>
        <span className="font-medium">In stock ({currentQty})</span>
        <span className="hidden group-hover:inline text-[10px] text-zinc-700 underline font-normal ml-0.5">
          {isPending ? "Updating..." : "Mark Out"}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={isPending}
      title="Click to mark this item In Stock"
      className="group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-700 hover:bg-red-100/90 border border-red-200/70 transition-all cursor-pointer shadow-xs disabled:opacity-60 disabled:cursor-not-allowed select-none"
    >
      <span className="h-2 w-2 rounded-full bg-red-500"></span>
      <span className="font-medium">Out of stock</span>
      <span className="hidden group-hover:inline text-[10px] text-red-800/80 underline font-normal ml-0.5">
        {isPending ? "Updating..." : "Mark In"}
      </span>
    </button>
  );
}
