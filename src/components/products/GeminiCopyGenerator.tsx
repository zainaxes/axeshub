"use client";

import { useState } from "react";
import { Sparkles, Copy, Check, Loader2 } from "lucide-react";

interface GeneratedCopy {
  description: string;
  highlights: string[];
  seoTitle: string;
  seoDescription: string;
  tags: string[];
}

export function GeminiCopyGenerator() {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [features, setFeatures] = useState("");
  const [tone, setTone] = useState<
    "professional" | "playful" | "luxury" | "minimalist" | "persuasive"
  >("professional");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GeneratedCopy | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/products/generate-copy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          category: category.trim() || undefined,
          features: features.trim() || undefined,
          tone,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to generate copy");
      }

      setResult(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function copyText(field: string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 1500);
  }

  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <Sparkles className="h-5 w-5 text-indigo-600" />
        <h2 className="text-lg font-semibold text-neutral-900">
          AI Product Copy &amp; SEO Studio
        </h2>
      </div>

      <form onSubmit={handleGenerate} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-neutral-700">
              Product Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Merino Wool Travel Hoodie"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-neutral-700">
              Category
            </label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. Apparel / Outerwear"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-neutral-700">
            Key Features &amp; Notes
          </label>
          <textarea
            rows={3}
            value={features}
            onChange={(e) => setFeatures(e.target.value)}
            placeholder="100% Australian merino wool, odor-resistant, hidden passport pocket, machine washable"
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-neutral-700">
              Tone:
            </label>
            <select
              value={tone}
              onChange={(e) =>
                setTone(
                  e.target.value as
                    | "professional"
                    | "playful"
                    | "luxury"
                    | "minimalist"
                    | "persuasive"
                )
              }
              className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="professional">Professional</option>
              <option value="persuasive">Persuasive</option>
              <option value="luxury">Luxury</option>
              <option value="minimalist">Minimalist</option>
              <option value="playful">Playful</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={loading || !title.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {loading ? "Generating..." : "Generate with Gemini"}
          </button>
        </div>
      </form>

      {error && (
        <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {result && (
        <div className="mt-6 space-y-4 border-t border-neutral-200 pt-5">
          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
                Description
              </span>
              <button
                type="button"
                onClick={() => copyText("description", result.description)}
                className="inline-flex items-center gap-1 text-xs text-neutral-500 hover:text-neutral-800"
              >
                {copiedField === "description" ? (
                  <Check className="h-3.5 w-3.5 text-green-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                Copy
              </button>
            </div>
            <p className="text-sm text-neutral-800">{result.description}</p>
          </div>

          <div>
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-neutral-500">
              Highlights
            </span>
            <ul className="list-disc space-y-1 pl-5 text-sm text-neutral-800">
              {result.highlights.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-neutral-500">
                SEO Title
              </span>
              <p className="text-sm font-medium text-neutral-900">
                {result.seoTitle}
              </p>
            </div>
            <div>
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-neutral-500">
                SEO Meta Description
              </span>
              <p className="text-sm text-neutral-700">
                {result.seoDescription}
              </p>
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-neutral-500">
              Tags
            </span>
            <div className="flex flex-wrap gap-1.5">
              {result.tags.map((tag, i) => (
                <span
                  key={i}
                  className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-medium text-neutral-700"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
