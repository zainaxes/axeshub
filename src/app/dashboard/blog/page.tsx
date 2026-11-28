"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2, FileText, Globe, Loader2 } from "lucide-react";

interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImage: string;
  category: string;
  author: string;
  status: "published" | "draft";
  createdAt: string;
}

export default function DashboardBlogPage() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Journal");
  const [coverImage, setCoverImage] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [content, setContent] = useState("");
  const [status, setStatus] = useState<"published" | "draft">("published");

  async function loadPosts() {
    setLoading(true);
    try {
      const res = await fetch("/api/dashboard/posts");
      const json = await res.json();
      if (json.success) setPosts(json.data || []);
    } catch {
      setError("Failed to load blog posts.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPosts();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, category, coverImage, excerpt, content, status }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to save post");
      }
      setTitle("");
      setExcerpt("");
      setContent("");
      setCoverImage("");
      setShowForm(false);
      await loadPosts();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    await fetch(`/api/dashboard/posts?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadPosts();
  }

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-black">Blog &amp; Editorial Posts</h1>
          <p className="text-xs text-[#737373] mt-1">
            Publish articles synced to your headless storefront via <code className="font-mono">/api/public/[store]/posts</code>
          </p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="h-9 px-4 bg-black text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5 hover:bg-neutral-800 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{showForm ? "Cancel" : "New post"}</span>
        </button>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">{error}</div>
      )}

      {showForm && (
        <form onSubmit={handleSave} className="bg-white border border-[#E5E5E5] rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-black mb-1">Title *</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="How Minimal Design Makes Your Home Feel Bigger"
                className="w-full h-9 px-3 border border-[#E5E5E5] rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-black mb-1">Category</label>
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Design, Lifestyle, Guide"
                className="w-full h-9 px-3 border border-[#E5E5E5] rounded-lg text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-black mb-1">Cover Image URL</label>
              <input
                value={coverImage}
                onChange={(e) => setCoverImage(e.target.value)}
                placeholder="https://..."
                className="w-full h-9 px-3 border border-[#E5E5E5] rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-black mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as "published" | "draft")}
                className="w-full h-9 px-3 border border-[#E5E5E5] rounded-lg text-xs bg-white"
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-black mb-1">Excerpt</label>
            <input
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              placeholder="Short summary shown on the blog listing card..."
              className="w-full h-9 px-3 border border-[#E5E5E5] rounded-lg text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-black mb-1">Content</label>
            <textarea
              rows={6}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write your full article content here..."
              className="w-full p-3 border border-[#E5E5E5] rounded-lg text-xs"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-5 bg-black text-white text-xs font-medium rounded-lg hover:bg-neutral-800 disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{saving ? "Publishing..." : "Publish post"}</span>
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="py-12 text-center text-xs text-[#737373]">Loading posts...</div>
      ) : posts.length === 0 ? (
        <div className="border border-dashed border-[#E5E5E5] rounded-xl p-12 text-center space-y-2">
          <FileText className="w-8 h-8 text-[#A3A3A3] mx-auto" />
          <p className="text-sm font-medium text-black">No blog posts yet</p>
          <p className="text-xs text-[#737373]">Create your first post to dynamically populate your headless website&apos;s blog.</p>
        </div>
      ) : (
        <div className="divide-y divide-[#E5E5E5] border border-[#E5E5E5] rounded-xl bg-white">
          {posts.map((post) => (
            <div key={post.id} className="p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-black truncate">{post.title}</span>
                  <span className="px-2 py-0.5 text-[10px] rounded-full bg-[#F5F5F5] text-[#525252] uppercase">
                    {post.status}
                  </span>
                </div>
                <div className="text-xs text-[#737373] mt-0.5 flex items-center gap-2">
                  <Globe className="w-3 h-3" />
                  <span>/blog/{post.slug}</span>
                  <span>•</span>
                  <span>{post.category}</span>
                </div>
              </div>
              <button
                onClick={() => handleDelete(post.id)}
                className="p-2 text-[#737373] hover:text-red-600 rounded-lg cursor-pointer"
                title="Delete post"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
