"use client";

import React, { useEffect, useState } from "react";
import {
  Play,
  Plus,
  Trash2,
  Loader2,
  CheckCircle2,
  FileCode2,
  Server,
  BookOpen,
} from "lucide-react";
import type {
  AxesAgentAutomation,
  AxesAgentCustomization,
  AxesCustomizationKind,
} from "@/lib/axes-agent/types";

export function AxesAgentAutomationsView({
  onRunPromptInChat,
}: {
  onRunPromptInChat?: (prompt: string) => void;
}) {
  const [automations, setAutomations] = useState<AxesAgentAutomation[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [prompt, setPrompt] = useState("");
  const [triggerType, setTriggerType] = useState<"manual" | "schedule" | "event">("manual");
  const [mode, setMode] = useState<"turbo" | "auto" | "default">("turbo");
  const [runFeedback, setRunFeedback] = useState<string | null>(null);

  const load = async () => {
    try {
      const res = await fetch("/api/axes-agent/automations");
      const data = await res.json();
      if (data.success) setAutomations(data.automations || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/axes-agent/automations")
      .then((r) => r.json())
      .then((data) => {
        if (active && data.success) setAutomations(data.automations || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !prompt.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/axes-agent/automations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, prompt, triggerType, mode }),
      });
      const data = await res.json();
      if (data.success && data.automation) {
        setAutomations((prev) => [data.automation, ...prev]);
        setName("");
        setPrompt("");
      }
    } finally {
      setCreating(false);
    }
  };

  const handleRunNow = async (auto: AxesAgentAutomation) => {
    setRunningId(auto.id);
    setRunFeedback(null);
    try {
      const res = await fetch("/api/axes-agent/automations/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: auto.id }),
      });
      const data = await res.json();
      setRunFeedback(data.reply || "Executed.");
      await load();
    } finally {
      setRunningId(null);
    }
  };

  const handleToggle = async (auto: AxesAgentAutomation) => {
    await fetch("/api/axes-agent/automations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: auto.id, isEnabled: !auto.isEnabled }),
    });
    setAutomations((prev) =>
      prev.map((a) => (a.id === auto.id ? { ...a, isEnabled: !a.isEnabled } : a))
    );
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/axes-agent/automations?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    setAutomations((prev) => prev.filter((a) => a.id !== id));
  };

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-5 text-[#000000]">
      <h2 className="text-base font-semibold tracking-tight">Automations</h2>

      <form
        onSubmit={handleCreate}
        className="rounded-xl border border-black/12 bg-[#d6d1dc] p-4 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Automation name"
            className="sm:col-span-2 h-9 rounded-lg border border-black/15 bg-[#d6d1dc] px-3 text-xs"
            required
          />
          <select
            value={triggerType}
            onChange={(e) => setTriggerType(e.target.value as any)}
            className="h-9 rounded-lg border border-black/15 bg-[#d6d1dc] px-3 text-xs"
          >
            <option value="manual">Manual</option>
            <option value="schedule">Schedule</option>
            <option value="event">Event</option>
          </select>
        </div>
        <textarea
          rows={2}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Prompt"
          className="w-full rounded-lg border border-black/15 bg-[#d6d1dc] p-3 text-xs"
          required
        />
        <div className="flex items-center justify-between">
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as any)}
            className="h-8 rounded-lg border border-black/15 bg-[#d6d1dc] px-2.5 text-xs"
          >
            <option value="turbo">Turbo</option>
            <option value="auto">Auto</option>
            <option value="default">Default</option>
          </select>
          <button
            type="submit"
            disabled={creating}
            className="h-8 px-3.5 rounded-lg bg-[#000000] hover:bg-[#000000] text-[#e1dde7] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>Add</span>
          </button>
        </div>
      </form>

      {runFeedback && (
        <div className="rounded-xl border border-[#006b6b]/25 bg-[#006b6b]/10 p-3.5 text-xs text-[#000000]">
          {runFeedback}
        </div>
      )}

      {loading ? (
        <div className="py-8 text-center text-xs text-[#3d3745]">Loading...</div>
      ) : automations.length === 0 ? (
        <div className="rounded-xl border border-dashed border-black/15 p-8 text-center text-xs text-[#3d3745]">
          No automations.
        </div>
      ) : (
        <div className="space-y-2.5">
          {automations.map((auto) => (
            <div
              key={auto.id}
              className="rounded-xl border border-black/12 bg-[#d6d1dc] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-[#000000]">{auto.name}</span>
                  <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#bbb4c4] text-[#1f1c24]">
                    {auto.triggerType} · {auto.mode}
                  </span>
                </div>
                <p className="text-xs text-[#1f1c24] line-clamp-2">{auto.prompt}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggle(auto)}
                  className={`h-7 px-2.5 rounded-md text-[11px] font-medium border cursor-pointer ${
                    auto.isEnabled
                      ? "bg-[#006b6b]/10 text-[#006b6b] border-[#006b6b]/25"
                      : "bg-[#bbb4c4] text-[#3d3745] border-black/10"
                  }`}
                >
                  {auto.isEnabled ? "Active" : "Paused"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onRunPromptInChat ? onRunPromptInChat(auto.prompt) : handleRunNow(auto)
                  }
                  disabled={runningId === auto.id}
                  className="h-7 px-2.5 rounded-md bg-[#000000] text-[#e1dde7] text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  {runningId === auto.id ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Play className="w-3 h-3" />
                  )}
                  <span>Run</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(auto.id)}
                  className="h-7 w-7 rounded-md border border-black/10 text-[#3d3745] hover:text-red-600 inline-flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AxesAgentCustomizationsView() {
  const [items, setItems] = useState<AxesAgentCustomization[]>([]);
  const [activeTab, setActiveTab] = useState<AxesCustomizationKind>("skill");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [mcpUrl, setMcpUrl] = useState("");
  const [mcpAuth, setMcpAuth] = useState("");

  const load = async () => {
    try {
      const res = await fetch("/api/axes-agent/customizations");
      const data = await res.json();
      if (data.success) setItems(data.customizations || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/axes-agent/customizations")
      .then((r) => r.json())
      .then((data) => {
        if (active && data.success) setItems(data.customizations || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/axes-agent/customizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: activeTab,
          name,
          description,
          content: activeTab === "mcp" ? mcpUrl : content,
          configJson:
            activeTab === "mcp"
              ? { url: mcpUrl.trim(), authHeader: mcpAuth.trim() || undefined }
              : {},
          isEnabled: true,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setName("");
        setDescription("");
        setContent("");
        setMcpUrl("");
        setMcpAuth("");
        await load();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (item: AxesAgentCustomization) => {
    await fetch("/api/axes-agent/customizations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, isEnabled: !item.isEnabled }),
    });
    setItems((prev) =>
      prev.map((x) => (x.id === item.id ? { ...x, isEnabled: !x.isEnabled } : x))
    );
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/axes-agent/customizations?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    setItems((prev) => prev.filter((x) => x.id !== id));
  };

  const filtered = items.filter((i) => i.kind === activeTab);

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-5 text-[#000000]">
      <h2 className="text-base font-semibold tracking-tight">Customizations</h2>

      <div className="flex items-center gap-2 border-b border-black/10 pb-2">
        {(
          [
            { id: "skill", label: "Skills", icon: FileCode2 },
            { id: "mcp", label: "MCP", icon: Server },
            { id: "rule", label: "Rules", icon: BookOpen },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                active
                  ? "bg-[#000000] text-[#e1dde7]"
                  : "bg-[#bbb4c4] text-[#1f1c24] hover:text-[#000000]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <form
        onSubmit={handleAdd}
        className="rounded-xl border border-black/12 bg-[#d6d1dc] p-4 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name"
            className="h-9 rounded-lg border border-black/15 bg-[#d6d1dc] px-3 text-xs"
            required
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description"
            className="h-9 rounded-lg border border-black/15 bg-[#d6d1dc] px-3 text-xs"
          />
        </div>

        {activeTab === "mcp" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="url"
              value={mcpUrl}
              onChange={(e) => setMcpUrl(e.target.value)}
              placeholder="Endpoint URL"
              className="h-9 rounded-lg border border-black/15 bg-[#d6d1dc] px-3 text-xs font-mono"
              required
            />
            <input
              type="password"
              value={mcpAuth}
              onChange={(e) => setMcpAuth(e.target.value)}
              placeholder="Auth header (optional)"
              className="h-9 rounded-lg border border-black/15 bg-[#d6d1dc] px-3 text-xs font-mono"
            />
          </div>
        ) : (
          <textarea
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Directive"
            className="w-full rounded-lg border border-black/15 bg-[#d6d1dc] p-3 text-xs"
            required
          />
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="h-8 px-3.5 rounded-lg bg-[#000000] hover:bg-[#000000] text-[#e1dde7] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>Add</span>
          </button>
        </div>
      </form>

      {loading ? (
        <div className="py-8 text-center text-xs text-[#3d3745]">Loading...</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-black/15 p-8 text-center text-xs text-[#3d3745]">
          None configured.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-black/12 bg-[#d6d1dc] p-4 flex items-start justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium text-[#000000]">{item.name}</span>
                  {item.isEnabled && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#006b6b]" />
                  )}
                </div>
                {item.description && (
                  <p className="text-xs text-[#1f1c24]">{item.description}</p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggle(item)}
                  className={`h-7 px-2.5 rounded-md text-[11px] font-medium border cursor-pointer ${
                    item.isEnabled
                      ? "bg-[#006b6b]/10 text-[#006b6b] border-[#006b6b]/25"
                      : "bg-[#bbb4c4] text-[#3d3745] border-black/10"
                  }`}
                >
                  {item.isEnabled ? "On" : "Off"}
                </button>
                {!item.isBuiltin && (
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                  className="h-7 w-7 rounded-md border border-black/10 text-[#3d3745] hover:text-red-600 inline-flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
