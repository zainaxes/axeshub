"use client";

import { useEffect, useState, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import { Bell, Volume2, VolumeX, X, ShoppingBag } from "lucide-react";

interface OrderSoundAlertProps {
  storeId?: string;
  storeSlug?: string;
}

interface IncomingLiveOrder {
  id: string;
  customerName: string;
  city: string;
  total: number;
  currency: string;
  itemsCount: number;
}

export function OrderSoundAlert({ storeId, storeSlug }: OrderSoundAlertProps) {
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

  useEffect(() => {
    const cleanStoreId = storeId?.trim();
    const cleanStoreSlug = storeSlug?.trim();
    if (!cleanStoreId && (!cleanStoreSlug || cleanStoreSlug === "master")) {
      return;
    }

    const supabase = createClient();
    const channelName = cleanStoreId
      ? `store-orders-${cleanStoreId}`
      : `store-orders-slug-${cleanStoreSlug}`;
    const channel = supabase.channel(channelName);

    channel
      .on("broadcast", { event: "ORDER_CREATED" }, (eventPayload) => {
        const payload = eventPayload?.payload;
        if (!payload) return;

        // Enforce strict tenant isolation even on payload delivery
        if (cleanStoreId && payload.storeId && payload.storeId !== cleanStoreId) {
          return;
        }
        if (cleanStoreSlug && payload.storeSlug && payload.storeSlug !== cleanStoreSlug) {
          return;
        }

        const orderCode = payload.id || "NEW";
        if (lastOrderIdRef.current === orderCode) return;
        lastOrderIdRef.current = orderCode;

        if (soundEnabled) {
          playOrderChime();
        }

        const orderCurrency = payload.currency || payload.purchase?.currency || "PKR";

        const newIncoming: IncomingLiveOrder = {
          id: orderCode,
          customerName: payload.client?.name || "Customer",
          city: payload.client?.address?.split(",")?.pop()?.trim() || "Delivery",
          total: Number(payload.purchase?.amountDueToday || 0),
          currency: orderCurrency,
          itemsCount: Number(payload.purchase?.itemsCount || 1),
        };

        setLiveOrder(newIncoming);

        if (
          typeof window !== "undefined" &&
          "Notification" in window &&
          Notification.permission === "granted"
        ) {
          new Notification(`New order #${orderCode}`, {
            body: `${orderCurrency} ${newIncoming.total.toLocaleString()} from ${newIncoming.customerName} (${newIncoming.city})`,
            icon: "/logo.png",
          });
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [storeId, storeSlug, soundEnabled]);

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
        new Notification("Axes Hub alerts enabled", {
          body: "You will receive desktop alerts for new store orders.",
        });
      }
    } catch {}
  }

  return (
    <>
      {liveOrder && (
        <div className="fixed bottom-6 right-6 z-50 max-w-sm w-full">
          <div className="rounded-xl border border-[rgba(239,233,222,0.14)] bg-[#1c1a18] p-4 shadow-[0_8px_24px_rgba(0,0,0,0.28)] text-[#e1dde7] flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#262421] border border-[rgba(239,233,222,0.12)] text-[#4cc38a] flex items-center justify-center shrink-0">
              <ShoppingBag className="w-4 h-4 stroke-[1.5]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4cc38a]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a]" />
                  New order received
                </span>
                <button
                  onClick={() => setLiveOrder(null)}
                  aria-label="Dismiss alert"
                  className="text-[#3d3745] hover:text-[#e1dde7] p-0.5 rounded cursor-pointer"
                >
                  <X className="w-3.5 h-3.5 stroke-[1.5]" />
                </button>
              </div>
              <div className="text-sm font-medium truncate mt-0.5 tabular-nums">
                #{liveOrder.id} · {liveOrder.currency} {liveOrder.total.toLocaleString()}
              </div>
              <div className="text-xs text-[#3d3745] truncate">
                {liveOrder.customerName} ({liveOrder.city}) · {liveOrder.itemsCount}{" "}
                {liveOrder.itemsCount === 1 ? "item" : "items"}
              </div>
              <div className="flex items-center gap-2 mt-3">
                <Link
                  href="/dashboard/orders"
                  onClick={() => setLiveOrder(null)}
                  className="inline-flex items-center h-7 rounded-md bg-[#bbb4c4] hover:bg-[#e2dbd0] text-[#000000] text-xs font-medium px-2.5 transition-colors"
                >
                  Open orders
                </Link>
                <button
                  onClick={() => setLiveOrder(null)}
                  className="h-7 rounded-md border border-[rgba(239,233,222,0.14)] hover:bg-[#262421] text-[#3d3745] text-xs px-2.5 transition-colors cursor-pointer"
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
            className="hidden lg:inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium border border-[rgba(239,233,222,0.12)] rounded-lg bg-[#262421] hover:bg-[#2f2c28] text-[#3d3745] hover:text-[#e1dde7] transition-colors cursor-pointer"
            title="Enable desktop notifications for orders"
          >
            <Bell className="w-3.5 h-3.5 stroke-[1.5]" />
            <span>Enable alerts</span>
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
          className={`inline-flex items-center gap-1.5 h-8 px-2.5 text-xs rounded-lg border transition-colors cursor-pointer ${
            soundEnabled
              ? "border-[rgba(76,195,138,0.28)] text-[#4cc38a] bg-[#262421] hover:bg-[#2f2c28]"
              : "border-[rgba(239,233,222,0.12)] text-[#3d3745] bg-[#262421] hover:text-[#e1dde7]"
          }`}
          title={soundEnabled ? "Mute order chimes" : "Enable order chimes"}
        >
          {soundEnabled ? (
            <Volume2 className="w-3.5 h-3.5 stroke-[1.5]" />
          ) : (
            <VolumeX className="w-3.5 h-3.5 stroke-[1.5]" />
          )}
          <span className="font-mono text-[11px] hidden xl:inline">
            {soundEnabled ? "Sound on" : "Muted"}
          </span>
        </button>
      </div>
    </>
  );
}
