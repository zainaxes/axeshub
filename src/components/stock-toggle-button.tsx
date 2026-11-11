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
      <span className="inline-flex items-center text-xs text-[#3d3745] px-2 py-0.5 rounded-md bg-[#bbb4c4] border border-[#a59cb0]">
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
        className="group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-[#bbb4c4] text-[#000000] hover:bg-[#bbb4c4] border border-[#a59cb0] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed select-none tabular-nums"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-[#1e3f20] shrink-0" />
        <span>In stock ({currentQty})</span>
        <span className="hidden group-hover:inline text-[11px] text-[#1f1c24] ml-0.5">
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
      className="group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-[#dfc5cc] text-[#7f1d1d] hover:bg-[#fee2e2] border border-[#b98390] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed select-none"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-[#b91c1c] shrink-0" />
      <span>Out of stock</span>
      <span className="hidden group-hover:inline text-[11px] text-[#7f1d1d] ml-0.5">
        {isPending ? "Updating" : "Mark in"}
      </span>
    </button>
  );
}
