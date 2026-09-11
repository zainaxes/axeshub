"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  createCategory,
  updateCategory,
  deleteCategory,
  reorderCategories,
} from "@/app/dashboard/categories/actions";
import Link from "next/link";
import type { Category } from "@/lib/types";

interface CategoryWithCount extends Category {
  productCount?: number;
}

interface CategoryListProps {
  categories: CategoryWithCount[];
}

export function CategoryList({ categories }: CategoryListProps) {
  const router = useRouter();
  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setLoading(true);
    setError(null);

    const result = await createCategory(newName);
    if (result.success) {
      setNewName("");
      setAdding(false);
      router.refresh();
    } else {
      setError(result.error ?? "Failed to create category.");
    }
    setLoading(false);
  }

  async function handleRename(categoryId: string) {
    if (!editName.trim()) return;
    setLoading(true);
    setError(null);

    const result = await updateCategory(categoryId, editName);
    if (result.success) {
      setEditingId(null);
      router.refresh();
    } else {
      setError(result.error ?? "Failed to rename category.");
    }
    setLoading(false);
  }

  async function handleDelete(categoryId: string) {
    setLoading(true);
    setError(null);

    const result = await deleteCategory(categoryId);
    if (result.success) {
      setDeletingId(null);
      router.refresh();
    } else {
      setError(result.error ?? "Failed to delete category.");
    }
    setLoading(false);
  }

  async function moveCategory(index: number, direction: "up" | "down") {
    const ids = categories.map((c) => c.id);
    const swapIndex = direction === "up" ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= ids.length) return;

    [ids[index], ids[swapIndex]] = [ids[swapIndex], ids[index]];
    await reorderCategories(ids);
    router.refresh();
  }

  return (
    <div className="max-w-lg">
      {error && (
        <div
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 mb-4"
          role="alert"
        >
          {error}
        </div>
      )}

      {categories.length === 0 && !adding ? (
        <div className="rounded-lg border border-border p-8 text-center">
          <p className="text-muted-foreground mb-4">
            No categories yet. Add your first category to organize your products.
          </p>
          <button
            onClick={() => setAdding(true)}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Add category
          </button>
        </div>
      ) : (
        <>
          <div className="rounded-lg border border-border divide-y divide-border mb-4">
            {categories.map((category, index) => (
              <div key={category.id} className="flex items-center gap-3 px-4 py-3">
                {/* Reorder buttons */}
                <div className="flex flex-col gap-0.5">
                  <button
                    onClick={() => moveCategory(index, "up")}
                    disabled={index === 0}
                    className="p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-25 transition-colors"
                    aria-label="Move up"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="18 15 12 9 6 15" />
                    </svg>
                  </button>
                  <button
                    onClick={() => moveCategory(index, "down")}
                    disabled={index === categories.length - 1}
                    className="p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-25 transition-colors"
                    aria-label="Move down"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>
                </div>

                {/* Name / Edit */}
                {editingId === category.id ? (
                  <div className="flex-1 flex items-center gap-2">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleRename(category.id);
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      className="flex-1 rounded-md border border-input bg-background px-2 py-1 text-sm focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                    <button
                      onClick={() => handleRename(category.id)}
                      disabled={loading}
                      className="text-sm text-primary font-medium hover:text-primary/80"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => setEditingId(null)}
                      className="text-sm text-muted-foreground hover:text-foreground"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="flex-1 flex items-center justify-between gap-3 min-w-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-sm font-medium truncate">
                        {category.name}
                      </span>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-muted text-muted-foreground shrink-0">
                        {category.productCount ?? 0} {(category.productCount ?? 0) === 1 ? "product" : "products"}
                      </span>
                    </div>
                    <Link
                      href={`/dashboard/products?category=${category.id}`}
                      className="text-xs text-primary font-medium hover:underline shrink-0 hidden sm:inline"
                    >
                      View products →
                    </Link>
                  </div>
                )}

                {/* Actions */}
                {editingId !== category.id && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setEditingId(category.id);
                        setEditName(category.name);
                      }}
                      className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                    >
                      Rename
                    </button>
                    <button
                      onClick={() => setDeletingId(category.id)}
                      className="text-xs text-muted-foreground hover:text-red-600 transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Add category */}
          {adding ? (
            <form onSubmit={handleAdd} className="flex items-center gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                autoFocus
                placeholder="Category name"
                className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
              />
              <button
                type="submit"
                disabled={loading}
                className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {loading ? "Adding..." : "Add"}
              </button>
              <button
                type="button"
                onClick={() => setAdding(false)}
                className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent transition-colors"
              >
                Cancel
              </button>
            </form>
          ) : (
            <button
              onClick={() => setAdding(true)}
              className="text-sm text-primary font-medium hover:text-primary/80"
            >
              + Add category
            </button>
          )}
        </>
      )}

      {/* Delete confirmation */}
      {deletingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-sm rounded-lg bg-background border border-border p-6 shadow-xl">
            <h3 className="text-base font-semibold mb-2">Delete category?</h3>
            <p className="text-sm text-muted-foreground mb-5">
              This cannot be undone. Products in this category will not be deleted.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setDeletingId(null)}
                disabled={loading}
                className="rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-accent transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(deletingId)}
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
