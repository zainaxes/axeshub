"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronDown, ChevronUp, ImagePlus, Plus, X } from "lucide-react";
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
    <div className="max-w-xl">
      {error && (
        <div
          className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-xs text-[#991b1b] mb-4"
          role="alert"
        >
          {error}
        </div>
      )}

      {categories.length === 0 && !adding ? (
        <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-10 text-center">
          <p className="text-xs text-[#1f1c24] mb-4">
            No categories yet. Add your first category to organize your products.
          </p>
          <button
            onClick={() => setAdding(true)}
            className="h-9 inline-flex items-center gap-1.5 rounded-lg bg-[#000000] px-4 text-xs font-medium text-[#e1dde7] hover:bg-[#1d1a22] transition-colors"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
            Add category
          </button>
        </div>
      ) : (
        <>
          <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] divide-y divide-[#a59cb0] mb-4 overflow-hidden">
            {categories.map((category, index) => (
              <div key={category.id} className="flex items-center gap-3 px-4 py-3 hover:bg-[#c8c2cf]/60 transition-colors">
                {/* Reorder buttons */}
                <div className="flex flex-col gap-0.5">
                  <button
                    onClick={() => moveCategory(index, "up")}
                    disabled={index === 0}
                    className="p-0.5 text-[#3d3745] hover:text-[#000000] disabled:opacity-25 transition-colors"
                    aria-label="Move up"
                  >
                    <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                  <button
                    onClick={() => moveCategory(index, "down")}
                    disabled={index === categories.length - 1}
                    className="p-0.5 text-[#3d3745] hover:text-[#000000] disabled:opacity-25 transition-colors"
                    aria-label="Move down"
                  >
                    <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.5} />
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
                        className="flex-1 h-8 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-2.5 text-xs text-[#000000] focus:border-[#000000] outline-none"
                      />
                      <button
                        onClick={() => handleRename(category.id)}
                        disabled={loading}
                        className="text-xs text-[#000000] font-medium hover:underline px-1.5"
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
                        className="text-xs text-[#1f1c24] hover:text-[#000000] px-1"
                      >
                        Cancel
                      </button>
                    </div>

                    {/* Category image options */}
                    <div className="flex items-center gap-3 pt-1">
                      {(editImagePreview || (category.image_url && !removeEditImage)) ? (
                        <div className="relative w-10 h-10 rounded-md overflow-hidden border border-[#a59cb0] shrink-0">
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
                            className="absolute inset-0 bg-[#000000]/65 text-[#e1dde7] flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity"
                            title="Remove image"
                            aria-label="Remove image"
                          >
                            <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                          </button>
                        </div>
                      ) : (
                        <label className="cursor-pointer text-xs text-[#1f1c24] hover:text-[#000000] inline-flex items-center gap-1.5 border border-dashed border-[#968da3] rounded-md px-2.5 py-1 hover:border-[#000000] transition-colors">
                          <ImagePlus className="w-3.5 h-3.5" strokeWidth={1.5} />
                          <span>Add image (optional)</span>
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
                      <span className="text-[11px] text-[#3d3745]">
                        Optional thumbnail for themes displaying category cards.
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex items-center justify-between gap-3 min-w-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {category.image_url && (
                        <div className="w-8 h-8 rounded-md overflow-hidden border border-[#a59cb0] shrink-0">
                          <img
                            src={category.image_url}
                            alt={category.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <span className="text-sm font-medium text-[#000000] truncate">
                        {category.name}
                      </span>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#bbb4c4] border border-[#a59cb0] text-[#1f1c24] tabular-nums shrink-0">
                        {category.productCount ?? 0} {(category.productCount ?? 0) === 1 ? "product" : "products"}
                      </span>
                    </div>
                    <Link
                      href={`/dashboard/products?category=${category.id}`}
                      className="text-xs text-[#1f1c24] hover:text-[#000000] font-medium shrink-0 hidden sm:inline-flex items-center gap-1 transition-colors"
                    >
                      <span>View products</span>
                      <ArrowRight className="w-3 h-3" strokeWidth={1.5} />
                    </Link>
                  </div>
                )}

                {/* Actions */}
                {editingId !== category.id && (
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => {
                        setEditingId(category.id);
                        setEditName(category.name);
                        setEditImageFile(null);
                        setEditImagePreview(null);
                        setRemoveEditImage(false);
                      }}
                      className="text-xs font-medium text-[#1f1c24] hover:text-[#000000] transition-colors"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => setDeletingId(category.id)}
                      className="text-xs font-medium text-[#1f1c24] hover:text-[#000000] transition-colors"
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
            <form onSubmit={handleAdd} className="space-y-3 rounded-xl border border-[#a59cb0] p-4 bg-[#d6d1dc]">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  autoFocus
                  placeholder="Category name (e.g. Summer Collection)"
                  className="flex-1 h-9 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3 text-xs text-[#000000] placeholder:text-[#3d3745] focus:border-[#000000] outline-none"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="h-9 rounded-lg bg-[#000000] px-4 text-xs font-medium text-[#e1dde7] hover:bg-[#1d1a22] disabled:opacity-50 transition-colors"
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
                  className="h-9 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3 text-xs font-medium text-[#000000] hover:bg-[#bbb4c4] transition-colors"
                >
                  Cancel
                </button>
              </div>

              {/* Optional category image */}
              <div className="flex items-center gap-3">
                {newImagePreview ? (
                  <div className="relative w-12 h-12 rounded-md overflow-hidden border border-[#a59cb0]">
                    <img src={newImagePreview} alt="Preview" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => {
                        setNewImageFile(null);
                        setNewImagePreview(null);
                      }}
                      aria-label="Remove image"
                            className="absolute inset-0 bg-[#000000]/65 text-[#e1dde7] flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity"
                    >
                      <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </button>
                  </div>
                ) : (
                  <label className="cursor-pointer text-xs text-[#1f1c24] hover:text-[#000000] inline-flex items-center gap-1.5 border border-dashed border-[#968da3] rounded-lg px-3 py-1.5 hover:border-[#000000] transition-colors">
                    <ImagePlus className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>Upload category image (optional)</span>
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
                      <span className="text-[11px] text-[#3d3745]">
                  Displayed automatically if your website theme shows category banners.
                </span>
              </div>
            </form>
          ) : (
            <button
              onClick={() => setAdding(true)}
              className="inline-flex items-center gap-1.5 text-xs text-[#000000] font-medium hover:underline"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
              Add category
            </button>
          )}
        </>
      )}

      {/* Delete confirmation */}
      {deletingId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/50 px-4"
          onClick={() => setDeletingId(null)}
        >
          <div
            className="w-full max-w-sm rounded-xl bg-[#d6d1dc] border border-[#a59cb0] p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold text-[#000000] mb-1.5">Delete category?</h3>
            <p className="text-xs text-[#1f1c24] mb-5 leading-relaxed">
              This action cannot be undone. Products assigned to this category will not be deleted.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeletingId(null)}
                disabled={loading}
                className="h-8 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3 text-xs font-medium text-[#000000] hover:bg-[#bbb4c4] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(deletingId)}
                disabled={loading}
                className="h-8 rounded-lg bg-[#991b1b] px-4 text-xs font-medium text-[#e1dde7] hover:bg-[#7f1d1d] disabled:opacity-50 transition-colors"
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
