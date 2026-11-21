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
      <span className="inline-flex items-center text-xs text-[#737373] px-2 py-0.5 rounded-md bg-white border border-[#E5E5E5]">
        Not tracked
      </span>
    );
  }

  const isInStock = currentQty > 0;

  async function handleToggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();

    startTransition(async () => {
      const prevQty = currentQty;
      setCurrentQty(isInStock ? 0 : 20);

      const res = await toggleProductStock(productId);
      if (res.success && typeof res.stockQuantity === "number") {
        setCurrentQty(res.stockQuantity);
        router.refresh();
      } else {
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
        title="Mark out of stock"
        className="group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-white text-[#000000] hover:bg-white border border-[#E5E5E5] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed select-none tabular-nums"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-black text-white shrink-0" />
        <span>In stock ({currentQty})</span>
        <span className="hidden group-hover:inline text-[11px] text-black ml-0.5">
          {isPending ? "Updating" : "Mark out"}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={isPending}
      title="Mark in stock"
      className="group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-[#F5F5F5] text-[#7f1d1d] hover:bg-[#fee2e2] border border-[#E5E5E5] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed select-none"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-[#b91c1c] shrink-0" />
      <span>Out of stock</span>
      <span className="hidden group-hover:inline text-[11px] text-[#7f1d1d] ml-0.5">
        {isPending ? "Updating" : "Mark in"}
      </span>
    </button>
  );
}
