"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BookOpen, Loader2, Play, Plus, Trash2, X } from "lucide-react";
import type { MemoryOrPlaybookRecord, MemoryScope } from "@/lib/agent/founder/memory-service";
import { useAgent } from "./AgentProvider";

interface FounderPlaybooksPanelProps {
  open: boolean;
  onClose: () => void;
}

export function FounderPlaybooksPanel({ open, onClose }: FounderPlaybooksPanelProps) {
  const { roleMode, sendMessage } = useAgent();
  const [items, setItems] = useState<MemoryOrPlaybookRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [title, setTitle] = useState("");
  const [triggerSlash, setTriggerSlash] = useState("");
  const [content, setContent] = useState("");
  const [scope, setScope] = useState<MemoryScope>(
    roleMode === "FOUNDER_OWNER" ? "playbook" : "store"
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadMemories = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/agent/memories", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed loading memories & playbooks.");
      const data = (await res.json()) as { items?: MemoryOrPlaybookRecord[] };
      setItems(data.items || []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Load error.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      void loadMemories();
    }, 0);
    return () => clearTimeout(t);
  }, [open, loadMemories]);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const memoryKey = title
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .slice(0, 60);

      const res = await fetch("/api/agent/memories", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope,
          memoryKey: memoryKey || `rule_${Date.now()}`,
          title: title.trim(),
          content: content.trim(),
          triggerSlash: scope === "playbook" ? triggerSlash.trim() || null : null,
          globalFounderScope: roleMode === "FOUNDER_OWNER",
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || "Save failed.");
      setTitle("");
      setTriggerSlash("");
      setContent("");
      await loadMemories();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed saving rule.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex justify-end" onClick={onClose}>
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white border-l border-[#E5E5E5] h-full flex flex-col text-[#171717]"
      >
        <div className="px-4 py-3 border-b border-[#E5E5E5] bg-[#FAFAFA] flex items-center justify-between gap-2 shrink-0">
          <div>
            <h2 className="text-xs font-semibold text-[#000000]">
              {roleMode === "FOUNDER_OWNER"
                ? "Founder Memory & Executive Playbooks"
                : "Store Memory & Standard Playbooks"}
            </h2>
            <p className="text-[11px] text-[#737373]">
              Persistent operating preferences & reusable `/` SOP commands
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close playbooks drawer"
            className="p-1 rounded hover:bg-white text-[#737373] hover:text-black cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[1.5]" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <form
            onSubmit={handleSave}
            className="rounded-md border border-[#E5E5E5] bg-[#FAFAFA] p-3 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#000000]">
                New Playbook or Memory Rule
              </span>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as MemoryScope)}
                className="h-7 px-2 rounded border border-[#E5E5E5] bg-white text-[11px] font-mono outline-none"
              >
                <option value="playbook">Playbook (/slash)</option>
                <option value="store">Store Memory</option>
                <option value="operations">Operations SOP</option>
                <option value="preference">Tone & Formatting</option>
                {roleMode === "FOUNDER_OWNER" && (
                  <option value="founder">Founder Executive</option>
                )}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Rule or playbook title"
                className="h-8 px-2.5 rounded border border-[#E5E5E5] bg-white text-xs outline-none focus:border-black"
              />
              {scope === "playbook" && (
                <input
                  type="text"
                  value={triggerSlash}
                  onChange={(e) => setTriggerSlash(e.target.value)}
                  placeholder="/custom-command (optional)"
                  className="h-8 px-2.5 rounded border border-[#E5E5E5] bg-white text-xs font-mono outline-none focus:border-black"
                />
              )}
            </div>

            <textarea
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Instruction injected into orchestrator or executed on playbook trigger..."
              className="w-full p-2.5 rounded border border-[#E5E5E5] bg-white text-xs outline-none focus:border-black resize-none"
            />

            {errorMsg && <p className="text-[11px] text-[#EF4444]">{errorMsg}</p>}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving || !title.trim() || !content.trim()}
                className="h-8 px-3 rounded bg-[#000000] hover:bg-[#262626] disabled:opacity-40 text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
              >
                {saving ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Plus className="w-3 h-3" />
                )}
                <span>Save Memory</span>
              </button>
            </div>
          </form>

          {loading ? (
            <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#737373]">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading playbooks & memory...</span>
            </div>
          ) : (
            <div className="space-y-2">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="rounded-md border border-[#E5E5E5] bg-white p-3 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <BookOpen className="w-3.5 h-3.5 text-[#737373] shrink-0" />
                      <span className="text-xs font-semibold text-[#000000] truncate">
                        {item.title}
                      </span>
                      {item.triggerSlash && (
                        <code className="px-1.5 py-0.5 rounded bg-[#FAFAFA] border border-[#E5E5E5] text-[10px] font-mono text-[#171717]">
                          {item.triggerSlash}
                        </code>
                      )}
                    </div>
                    <span className="text-[10px] font-mono text-[#737373] uppercase shrink-0">
                      {item.scope}
                    </span>
                  </div>

                  <p className="text-xs text-[#525252] leading-relaxed">{item.content}</p>

                  <div className="flex items-center justify-end gap-1.5 pt-1">
                    {item.triggerSlash && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          void sendMessage(item.triggerSlash!);
                        }}
                        className="h-6 px-2 rounded bg-[#000000] hover:bg-[#262626] text-white text-[10px] font-medium flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="w-2.5 h-2.5" />
                        <span>Run Now</span>
                      </button>
                    )}

                    {!item.isBuiltin && (
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch(`/api/agent/memories?id=${encodeURIComponent(item.id)}`, {
                            method: "DELETE",
                          });
                          await loadMemories();
                        }}
                        aria-label="Delete memory"
                        className="h-6 w-6 rounded border border-[#E5E5E5] hover:border-[#EF4444] text-[#737373] hover:text-[#EF4444] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
