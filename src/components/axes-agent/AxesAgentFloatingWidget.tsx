"use client";

import React, { useEffect, useRef, useState } from "react";
import { AxesAgentWorkspace } from "./AxesAgentWorkspace";
import { HoverLottieIcon } from "@/components/common/HoverLottieIcon";

interface AxesAgentFloatingWidgetProps {
  storeName: string;
  storeSlug: string;
  userName?: string;
}

const POS_STORAGE_KEY = "axes_agent_fab_pos_v1";

export function AxesAgentFloatingWidget({
  storeName,
  storeSlug,
  userName,
}: AxesAgentFloatingWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [targetConvId, setTargetConvId] = useState<string | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  const draggingRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  useEffect(() => {
    const computeDefault = () => ({
      x: Math.max(16, window.innerWidth - 76),
      y: Math.max(80, window.innerHeight - 136),
    });

    const rafId = window.requestAnimationFrame(() => {
      try {
        const raw = localStorage.getItem(POS_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (typeof parsed.x === "number" && typeof parsed.y === "number") {
            setPos({
              x: Math.min(Math.max(12, parsed.x), window.innerWidth - 68),
              y: Math.min(Math.max(64, parsed.y), window.innerHeight - 68),
            });
            return;
          }
        }
      } catch {
        // Ignore storage read issues
      }
      setPos(computeDefault());
    });
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  useEffect(() => {
    const onResize = () => {
      setPos((curr) =>
        curr
          ? {
              x: Math.min(Math.max(12, curr.x), window.innerWidth - 68),
              y: Math.min(Math.max(64, curr.y), window.innerHeight - 68),
            }
          : curr
      );
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const onOpenEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ conversationId?: string }>).detail;
      if (detail?.conversationId) {
        setTargetConvId(detail.conversationId);
      }
      setIsOpen(true);
    };
    window.addEventListener("axes-agent:open", onOpenEvent);
    return () => window.removeEventListener("axes-agent:open", onOpenEvent);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!pos) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current.active) return;
    const dx = e.clientX - draggingRef.current.startX;
    const dy = e.clientY - draggingRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      draggingRef.current.moved = true;
    }
    const nextX = Math.min(
      Math.max(12, draggingRef.current.origX + dx),
      window.innerWidth - 68
    );
    const nextY = Math.min(
      Math.max(64, draggingRef.current.origY + dy),
      window.innerHeight - 68
    );
    setPos({ x: nextX, y: nextY });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current.active) return;
    const wasMoved = draggingRef.current.moved;
    draggingRef.current.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    if (wasMoved && pos) {
      try {
        localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(pos));
      } catch {
        // Ignore
      }
    } else {
      setIsOpen(true);
      setIsHovered(false);
    }
  };

  return (
    <>
      {!isOpen && pos && (
        <div
          style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
          className="fixed z-50 flex items-center"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          {/* Animated Hover Pill */}
          <div
            className={`pointer-events-none absolute right-16 whitespace-nowrap rounded-xl border border-[#E5E5E5]/50 bg-black text-white px-3.5 py-2 text-white shadow-xl transition-all duration-200 ${
              isHovered
                ? "opacity-100 translate-x-0 scale-100"
                : "opacity-0 translate-x-2 scale-95"
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-[#E5E5E5] animate-pulse" />
              <span>Dashboard Agent</span>
            </div>
            <p className="text-[11px] text-[#F5F5F5] mt-0.5">
              {isRunning ? "Running in background..." : "Store Operations & Management"}
            </p>
          </div>

          <button
            type="button"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            aria-label="Open Axes Agent"
            className="relative w-14 h-14 rounded-full bg-black text-white hover:bg-neutral-800 text-white border border-[#E5E5E5]/75 shadow-[0_10px_28px_rgba(30,63,32,0.28)] flex items-center justify-center cursor-grab active:cursor-grabbing transition-transform hover:scale-105 select-none touch-none p-2"
          >
            <HoverLottieIcon
              animationPath="/animations/agent-bot.json"
              size={36}
              active={isRunning || isHovered}
              loopOnHover={true}
            />
            {isRunning && (
              <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#E5E5E5] border-2 border-[#000000] animate-ping" />
            )}
          </button>
        </div>
      )}

      <div
        className={`fixed inset-4 sm:inset-6 lg:inset-10 z-50 rounded-2xl border border-black/15 bg-white shadow-[0_24px_80px_rgba(0,0,0,0.28)] overflow-hidden transition-all duration-200 ${
          isOpen
            ? "opacity-100 pointer-events-auto scale-100"
            : "opacity-0 pointer-events-none scale-95 invisible"
        }`}
      >
        <AxesAgentWorkspace
          storeName={storeName}
          storeSlug={storeSlug}
          userName={userName}
          variant="overlay"
          agentRole="dashboard"
          isMinimized={!isOpen}
          onMinimize={() => setIsOpen(false)}
          onRunningStateChange={setIsRunning}
          initialConversationId={targetConvId}
        />
      </div>
    </>
  );
}
