"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  deleteProduct,
  duplicateProduct,
  toggleProductStatus,
  toggleProductStock,
} from "@/app/dashboard/products/actions";

interface ProductActionsProps {
  productId: string;
  productName: string;
  status: string;
  stockQuantity?: number;
}

export function ProductActions({
  productId,
  productName,
  status,
  stockQuantity = 0,
}: ProductActionsProps) {
  const router = useRouter();
  const [showMenu, setShowMenu] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleDuplicate() {
    setLoading(true);
    setShowMenu(false);
    const result = await duplicateProduct(productId);
    if (result.success && result.productId) {
      router.push(`/dashboard/products/${result.productId}/edit`);
    }
    setLoading(false);
  }

  async function handleToggleStatus() {
    setLoading(true);
    setShowMenu(false);
    const newStatus = status === "published" ? "draft" : "published";
    await toggleProductStatus(productId, newStatus);
    setLoading(false);
    router.refresh();
  }

  async function handleToggleStock() {
    setLoading(true);
    setShowMenu(false);
    await toggleProductStock(productId);
    setLoading(false);
    router.refresh();
  }

  async function handleDelete() {
    setLoading(true);
    const result = await deleteProduct(productId);
    if (result.success) {
      setShowDeleteConfirm(false);
      router.refresh();
    }
    setLoading(false);
  }

  return (
    <div className="relative">
      <button
        onClick={() => setShowMenu(!showMenu)}
        disabled={loading}
        className="p-2 rounded-md text-muted-foreground hover:bg-accent transition-colors disabled:opacity-50"
        aria-label="Product actions"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="1" />
          <circle cx="12" cy="5" r="1" />
          <circle cx="12" cy="19" r="1" />
        </svg>
      </button>

      {showMenu && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setShowMenu(false)}
          />
          <div className="absolute right-0 top-full z-50 mt-1 w-48 rounded-md border border-border bg-background shadow-lg py-1">
            <button
              onClick={() => {
                setShowMenu(false);
                router.push(`/dashboard/products/${productId}/edit`);
              }}
              className="w-full text-left px-3 py-2 text-sm hover:bg-accent transition-colors"
            >
              Edit
            </button>
            <button
              onClick={handleToggleStock}
              className="w-full text-left px-3 py-2 text-sm hover:bg-accent transition-colors flex items-center justify-between"
            >
              <span>{stockQuantity > 0 ? "Mark Out of stock" : "Mark In stock"}</span>
              <span className={`w-2 h-2 rounded-full ${stockQuantity > 0 ? "bg-red-500" : "bg-black text-white"}`}></span>
            </button>
            <button
              onClick={handleToggleStatus}
              className="w-full text-left px-3 py-2 text-sm hover:bg-accent transition-colors"
            >
              {status === "published" ? "Unpublish" : "Publish"}
            </button>
            <button
              onClick={handleDuplicate}
              className="w-full text-left px-3 py-2 text-sm hover:bg-accent transition-colors"
            >
              Duplicate
            </button>
            <hr className="my-1 border-border" />
            <button
              onClick={() => {
                setShowMenu(false);
                setShowDeleteConfirm(true);
              }}
              className="w-full text-left px-3 py-2 text-sm text-[#7f1d1d] hover:bg-[#F5F5F5] transition-colors"
            >
              Delete
            </button>
          </div>
        </>
      )}

      {/* Delete confirmation */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-sm rounded-lg bg-background border border-border p-6 shadow-xl">
            <h3 className="text-base font-semibold mb-2">
              Delete &ldquo;{productName}&rdquo;?
            </h3>
            <p className="text-sm text-muted-foreground mb-5">
              This cannot be undone.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                disabled={loading}
                className="rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-accent transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={loading}
                className="rounded-md bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50 transition-colors"
              >
                {loading ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
