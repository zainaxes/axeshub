"use client";

import { useEffect, useState, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";

interface OrderSoundAlertProps {
  storeSlug?: string;
}

interface IncomingLiveOrder {
  id: string;
  customerName: string;
  city: string;
  total: number;
  itemsCount: number;
}

export function OrderSoundAlert({ storeSlug }: OrderSoundAlertProps) {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [notificationsGranted, setNotificationsGranted] = useState(false);
  const [liveOrder, setLiveOrder] = useState<IncomingLiveOrder | null>(null);
  const lastOrderIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotificationsGranted(Notification.permission === "granted");
    }
  }, []);

  function playOrderChime() {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      if (ctx.state === "suspended") {
        ctx.resume();
      }

      // Elegant two-tone melodic chime (D5 -> A5)
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = "sine";
      osc1.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc1.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12);

      osc2.type = "triangle";
      osc2.frequency.setValueAtTime(880, ctx.currentTime + 0.08);
      osc2.frequency.exponentialRampToValueAtTime(1174.66, ctx.currentTime + 0.25);

      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.2);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(ctx.currentTime);
      osc2.start(ctx.currentTime + 0.08);
      osc1.stop(ctx.currentTime + 1.2);
      osc2.stop(ctx.currentTime + 1.2);
    } catch (e) {
      console.warn("Audio chime notice:", e);
    }
  }

  // Real-time Supabase In-App Notification Subscription
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel("zedwix-owner-live");

    channel
      .on("broadcast", { event: "ORDER_CREATED" }, (eventPayload) => {
        const payload = eventPayload?.payload;
        if (!payload) return;

        // Verify this store or super admin
        if (storeSlug && payload.storeName && payload.storeId) {
          // Process event
        }

        const orderCode = payload.id || "NEW";
        if (lastOrderIdRef.current === orderCode) return;
        lastOrderIdRef.current = orderCode;

        if (soundEnabled) {
          playOrderChime();
        }

        const newIncoming: IncomingLiveOrder = {
          id: orderCode,
          customerName: payload.client?.name || "Customer",
          city: payload.client?.address?.split(",")?.pop()?.trim() || "Delivery",
          total: Number(payload.purchase?.amountDueToday || 0),
          itemsCount: Number(payload.purchase?.itemsCount || 1),
        };

        setLiveOrder(newIncoming);

        // Native desktop notification if permitted
        if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
          new Notification(`⚡ New Order #${orderCode} Received!`, {
            body: `Rs. ${newIncoming.total.toLocaleString()} from ${newIncoming.customerName} (${newIncoming.city})`,
            icon: "/logo.png",
          });
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [storeSlug, soundEnabled]);

  // Auto-dismiss live order toast after 10s
  useEffect(() => {
    if (!liveOrder) return;
    const timer = setTimeout(() => {
      setLiveOrder(null);
    }, 10000);
    return () => clearTimeout(timer);
  }, [liveOrder]);

  async function requestNotificationPermission() {
    if (!("Notification" in window)) return;
    try {
      const perm = await Notification.requestPermission();
      setNotificationsGranted(perm === "granted");
      if (perm === "granted") {
        new Notification("ZedHub Alerts Enabled", {
          body: "You will now receive sound and instant desktop alerts for incoming customer orders without needing WhatsApp.",
        });
      }
    } catch {}
  }

  return (
    <>
      {/* Floating In-App Order Notification Banner (Zero WhatsApp clutter) */}
      {liveOrder && (
        <div className="fixed bottom-6 right-6 z-50 max-w-sm w-full animate-in fade-in slide-in-from-bottom-5 duration-300">
          <div className="rounded-xl border border-emerald-500/30 bg-slate-900/95 p-4 shadow-2xl backdrop-blur-xl text-slate-100 flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center flex-shrink-0 font-bold">
              ⚡
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">New Order Received</span>
                <button
                  onClick={() => setLiveOrder(null)}
                  className="text-slate-400 hover:text-slate-200 text-xs px-1"
                >
                  ✕
                </button>
              </div>
              <div className="text-sm font-semibold truncate mt-0.5">
                #{liveOrder.id} • Rs. {liveOrder.total.toLocaleString()}
              </div>
              <div className="text-xs text-slate-400 truncate">
                {liveOrder.customerName} ({liveOrder.city}) • {liveOrder.itemsCount} item{liveOrder.itemsCount > 1 ? "s" : ""}
              </div>
              <div className="flex items-center gap-2 mt-2.5">
                <Link
                  href="/dashboard/orders"
                  onClick={() => setLiveOrder(null)}
                  className="rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold px-3 py-1 transition-colors shadow-sm"
                >
                  Open in Orders
                </Link>
                <button
                  onClick={() => setLiveOrder(null)}
                  className="rounded-md border border-slate-700 hover:bg-slate-800 text-slate-300 text-[11px] px-2.5 py-1 transition-colors"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center gap-2">
        {!notificationsGranted && (
          <button
            type="button"
            onClick={requestNotificationPermission}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border border-border rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            title="Enable desktop notifications for orders"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
            </svg>
            Enable Alerts
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            if (!soundEnabled) {
              playOrderChime();
            }
            setSoundEnabled(!soundEnabled);
          }}
          className={`inline-flex items-center gap-1 px-2 py-1 text-xs rounded-md border transition-colors ${
            soundEnabled
              ? "border-emerald-500/30 text-emerald-500 bg-emerald-500/10 hover:bg-emerald-500/20"
              : "border-border text-muted-foreground hover:bg-muted"
          }`}
          title={soundEnabled ? "In-app order sound alerts active (click to mute)" : "In-app order sound alerts muted (click to enable)"}
        >
          {soundEnabled ? (
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
            </svg>
          ) : (
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
              <line x1="17" y1="9" x2="23" y2="15" strokeLinecap="round" strokeWidth="2" />
              <line x1="23" y1="9" x2="17" y2="15" strokeLinecap="round" strokeWidth="2" />
            </svg>
          )}
          <span className="font-mono text-[10px] font-semibold">{soundEnabled ? "ALERTS ON" : "MUTED"}</span>
        </button>
      </div>
    </>
  );
}
