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
  const [newImageFile, setNewImageFile] = useState<File | null>(null);
  const [newImagePreview, setNewImagePreview] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editImageFile, setEditImageFile] = useState<File | null>(null);
  const [editImagePreview, setEditImagePreview] = useState<string | null>(null);
  const [removeEditImage, setRemoveEditImage] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setLoading(true);
    setError(null);

    const formData = new FormData();
    if (newImageFile) {
      formData.append("image", newImageFile);
    }

    const result = await createCategory(newName, formData);
    if (result.success) {
      setNewName("");
      setNewImageFile(null);
      setNewImagePreview(null);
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

    const formData = new FormData();
    if (removeEditImage) {
      formData.append("removeImage", "true");
    } else if (editImageFile) {
      formData.append("image", editImageFile);
    }

    const result = await updateCategory(categoryId, editName, formData);
    if (result.success) {
      setEditingId(null);
      setEditImageFile(null);
      setEditImagePreview(null);
      setRemoveEditImage(false);
      router.refresh();
    } else {
      setError(result.error ?? "Failed to update category.");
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
                  <div className="flex-1 flex flex-col gap-2">
                    <div className="flex items-center gap-2">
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
                        onClick={() => {
                          setEditingId(null);
                          setEditImageFile(null);
                          setEditImagePreview(null);
                          setRemoveEditImage(false);
                        }}
                        className="text-sm text-muted-foreground hover:text-foreground"
                      >
                        Cancel
                      </button>
                    </div>

                    {/* Category Image Options */}
                    <div className="flex items-center gap-3 pt-1">
                      {(editImagePreview || (category.image_url && !removeEditImage)) ? (
                        <div className="relative w-10 h-10 rounded-md overflow-hidden border border-border shrink-0">
                          <img
                            src={editImagePreview || category.image_url!}
                            alt="Category thumbnail"
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setEditImageFile(null);
                              setEditImagePreview(null);
                              setRemoveEditImage(true);
                            }}
                            className="absolute inset-0 bg-black/60 text-white flex items-center justify-center text-xs opacity-0 hover:opacity-100 transition-opacity"
                            title="Remove image"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <label className="cursor-pointer text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 border border-dashed border-border rounded px-2 py-1">
                          <span>📷 Add Image (Optional)</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                setEditImageFile(file);
                                setEditImagePreview(URL.createObjectURL(file));
                                setRemoveEditImage(false);
                              }
                            }}
                          />
                        </label>
                      )}
                      <span className="text-[11px] text-muted-foreground">
                        Optional image for websites that display category banners/cards.
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex items-center justify-between gap-3 min-w-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {category.image_url && (
                        <div className="w-8 h-8 rounded-md overflow-hidden border border-border shrink-0">
                          <img
                            src={category.image_url}
                            alt={category.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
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
                        setEditImageFile(null);
                        setEditImagePreview(null);
                        setRemoveEditImage(false);
                      }}
                      className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                    >
                      Edit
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
            <form onSubmit={handleAdd} className="space-y-3 rounded-lg border border-border p-4 bg-muted/20">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  autoFocus
                  placeholder="Category name (e.g. Summer Collection)"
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
                  onClick={() => {
                    setAdding(false);
                    setNewImageFile(null);
                    setNewImagePreview(null);
                  }}
                  className="rounded-md border border-border px-3 py-2 text-sm hover:bg-accent transition-colors"
                >
                  Cancel
                </button>
              </div>

              {/* Optional Category Image */}
              <div className="flex items-center gap-3">
                {newImagePreview ? (
                  <div className="relative w-12 h-12 rounded-md overflow-hidden border border-border">
                    <img src={newImagePreview} alt="Preview" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => {
                        setNewImageFile(null);
                        setNewImagePreview(null);
                      }}
                      className="absolute inset-0 bg-black/60 text-white flex items-center justify-center text-xs opacity-0 hover:opacity-100 transition-opacity"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <label className="cursor-pointer text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 border border-dashed border-border rounded-md px-3 py-2 hover:border-primary transition-colors">
                    <span>📷 Upload Category Image (Optional)</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setNewImageFile(file);
                          setNewImagePreview(URL.createObjectURL(file));
                        }
                      }}
                    />
                  </label>
                )}
                <span className="text-[11px] text-muted-foreground">
                  Optional — if your website layout has category images, it will appear automatically.
                </span>
              </div>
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
