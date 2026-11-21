"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  PushCampaign,
  PushConfig,
  SignalAnalytics,
} from "@/lib/apps/signal/service";
import {
  createCampaignAction,
  dispatchCampaignAction,
} from "./actions";

interface SignalViewProps {
  storeId: string;
  initialConfig: PushConfig;
  initialAnalytics: SignalAnalytics;
  initialCampaigns: PushCampaign[];
}

export function SignalView({
  storeId,
  initialConfig,
  initialAnalytics,
  initialCampaigns,
}: SignalViewProps) {
  const [config, setConfig] = useState<PushConfig>(initialConfig);
  const [analytics, setAnalytics] = useState<SignalAnalytics>(initialAnalytics);
  const [campaigns, setCampaigns] = useState<PushCampaign[]>(initialCampaigns);
  const [activeTab, setActiveTab] = useState<"campaigns" | "compose" | "settings">("campaigns");
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Compose campaign form state
  const [title, setTitle] = useState("Flash Sale: 20% Off Everything");
  const [body, setBody] = useState("Use code FLASH20 at checkout today only. Limited quantities.");
  const [targetUrl, setTargetUrl] = useState("/collections/all");

  const handleCreateAndDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      alert("Please provide title and body.");
      return;
    }

    setSaving(true);
    setStatusMessage(null);
    const createRes = await createCampaignAction(storeId, {
      title,
      body,
      targetUrl: targetUrl.trim() || "/",
    });

    if (!createRes.success || !createRes.campaign) {
      setSaving(false);
      setStatusMessage("Failed to create campaign: " + (createRes.error || "Unknown error"));
      return;
    }

    // Now dispatch immediately
    const dispatchRes = await dispatchCampaignAction(storeId, createRes.campaign.id);
    setSaving(false);

    if (dispatchRes.success) {
      setCampaigns([
        {
          ...createRes.campaign,
          status: "completed",
          total_sent: dispatchRes.deliveredCount,
          total_targeted: dispatchRes.targetedCount,
        },
        ...campaigns,
      ]);
      setAnalytics((prev) => ({
        ...prev,
        totalCampaignsSent: prev.totalCampaignsSent + 1,
        totalNotificationsDelivered: prev.totalNotificationsDelivered + dispatchRes.deliveredCount,
      }));
      setStatusMessage(
        `Dispatched to ${dispatchRes.targetedCount} subscribers (${dispatchRes.deliveredCount} delivered, ${dispatchRes.expiredCount} expired endpoints retired).`
      );
      setActiveTab("campaigns");
    } else {
      setStatusMessage("Campaign created but dispatch failed: " + dispatchRes.error);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-4 pb-4 border-b border-[#E7E3D8]">
        <div>
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/apps"
              className="text-xs text-[#68665D] hover:text-[#292923] transition-colors"
            >
              Apps
            </Link>
            <span className="text-xs text-[#E7E3D8]">/</span>
            <span className="text-xs text-[#292923] font-medium">Signal</span>
          </div>
          <h1 className="text-xl font-semibold text-[#292923] mt-1 tracking-tight">
            Signal
          </h1>
          <p className="text-xs text-[#68665D] mt-0.5">
            Web push notifications, VAPID key lifecycle, and automated expired endpoint rotation.
          </p>
        </div>

        <Link
          href="/dashboard/apps/signal"
          className="text-xs text-[#68665D] hover:text-[#292923] transition-colors self-start"
        >
          App details
        </Link>
      </div>

      {statusMessage && (
        <div className="py-2 px-3 text-xs border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]">
          {statusMessage}
        </div>
      )}

      {/* Horizontal Metric Ledger */}
      <div className="py-2.5 px-4 bg-[#FFFEFA] border border-[#E7E3D8] flex flex-wrap items-center gap-6 text-xs">
        <div>
          <span className="text-[#68665D]">Active subscribers: </span>
          <span className="font-semibold text-[#292923]">{analytics.activeSubscribersCount}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Total sent: </span>
          <span className="font-semibold text-[#292923]">{analytics.totalCampaignsSent}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Delivered messages: </span>
          <span className="font-semibold text-[#292923]">{analytics.totalNotificationsDelivered}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Click-through rate: </span>
          <span className="font-medium text-[#292923]">
            {analytics.clickThroughRatePercent}% ({analytics.totalClicks} clicks)
          </span>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="border-b border-[#E7E3D8] flex items-center gap-6 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab("campaigns")}
          className={`pb-2.5 transition-colors ${
            activeTab === "campaigns"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Push campaigns ({campaigns.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("compose")}
          className={`pb-2.5 transition-colors ${
            activeTab === "compose"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Compose push
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("settings")}
          className={`pb-2.5 transition-colors ${
            activeTab === "settings"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          VAPID configuration
        </button>
      </div>

      {/* Tab: Campaigns */}
      {activeTab === "campaigns" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#68665D]">
              Dispatched browser campaigns with verified delivery metrics.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab("compose")}
              className="px-3 py-1.5 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors"
            >
              Compose push
            </button>
          </div>

          <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
            {campaigns.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#68665D]">
                No push campaigns sent yet. Click &quot;Compose push&quot; to send your first browser notification.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                    <th className="py-2.5 px-4 font-medium">Campaign title</th>
                    <th className="py-2.5 px-4 font-medium">Notification body</th>
                    <th className="py-2.5 px-4 font-medium">Destination</th>
                    <th className="py-2.5 px-4 font-medium text-right">Sent</th>
                    <th className="py-2.5 px-4 font-medium text-right">Clicks</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium text-right">Dispatched</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E3D8]">
                  {campaigns.map((camp) => (
                    <tr key={camp.id} className="hover:bg-[#F7F5EE]/40 transition-colors">
                      <td className="py-3 px-4 font-medium text-[#292923]">{camp.title}</td>
                      <td className="py-3 px-4 text-[#68665D] max-w-xs truncate">{camp.body}</td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#68665D]">{camp.target_url}</td>
                      <td className="py-3 px-4 text-right font-medium text-[#292923]">{camp.total_sent}</td>
                      <td className="py-3 px-4 text-right font-medium text-[#292923]">{camp.total_clicked}</td>
                      <td className="py-3 px-4 capitalize text-[#292923]">{camp.status}</td>
                      <td className="py-3 px-4 text-right text-[#68665D] whitespace-nowrap">
                        {camp.sent_at ? new Date(camp.sent_at).toLocaleDateString() : "Pending"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Tab: Compose Notification */}
      {activeTab === "compose" && (
        <div className="max-w-xl">
          <form onSubmit={handleCreateAndDispatch} className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-4 text-xs">
            <div className="border-b border-[#E7E3D8] pb-2">
              <h2 className="text-xs font-semibold text-[#292923]">Compose web push notification</h2>
              <p className="text-xs text-[#68665D] mt-0.5">
                Immediate dispatch to all opted-in desktop and mobile browser endpoints.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#292923] mb-1">Notification title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#292923] mb-1">Notification body</label>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#292923] mb-1">Target click URL</label>
              <input
                type="text"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923] font-mono text-xs"
                required
              />
            </div>

            {/* Specimen Preview */}
            <div className="border border-[#E7E3D8] p-3 bg-[#F7F5EE] space-y-1">
              <span className="text-[11px] font-mono text-[#68665D] block mb-1">[Specimen Preview]</span>
              <p className="text-xs font-semibold text-[#292923]">{title || "Notification Title"}</p>
              <p className="text-xs text-[#68665D]">{body || "Notification body text goes here."}</p>
              <p className="text-[11px] text-[#68665D] font-mono mt-1">{targetUrl || "/"}</p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E7E3D8]">
              <button
                type="button"
                onClick={() => setActiveTab("campaigns")}
                className="px-3 py-1.5 border border-[#E7E3D8] text-xs text-[#292923] hover:bg-[#F7F5EE] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-1.5 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors disabled:opacity-50"
              >
                {saving ? "Dispatching..." : "Dispatch push now"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab: VAPID Settings */}
      {activeTab === "settings" && (
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-4 max-w-xl text-xs">
          <div className="border-b border-[#E7E3D8] pb-2">
            <h2 className="text-xs font-semibold text-[#292923]">Store VAPID keypair configuration</h2>
            <p className="text-xs text-[#68665D] mt-0.5">
              Voluntary Application Server Identification authenticates your store directly to browser push gateways (APNs, Mozilla Autopush, Google FCM).
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#292923] mb-1">VAPID public key (Service worker safe)</label>
            <input
              type="text"
              readOnly
              value={config.vapid_public_key}
              className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#F7F5EE] font-mono text-[11px] text-[#292923]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#292923] mb-1">Sender contact email</label>
            <input
              type="text"
              readOnly
              value={config.contact_email}
              className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#F7F5EE] text-[#292923]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#292923] mb-1">Max daily notifications per subscriber</label>
            <input
              type="text"
              readOnly
              value={`${config.max_notifications_per_day} per day`}
              className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#F7F5EE] text-[#292923]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
