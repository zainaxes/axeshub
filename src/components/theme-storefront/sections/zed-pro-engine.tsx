"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { PublicProduct, PublicProductVariant } from "@/lib/types";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";
import { CommerceContext } from "@/lib/theme-engine/bindings";
import { ZedProItemMeta } from "@/lib/theme-engine/zed-pro-catalog";
import {
  Phone,
  Sparkles,
  ShoppingBag,
  X,
  ChevronDown,
  ChevronUp,
  Check,
  ArrowRight,
  Info,
  ShieldCheck,
  RotateCcw,
  RotateCw,
  Truck,
  MessageCircle,
  Package,
} from "lucide-react";
import { LiveTryOnModal } from "../virtual-try-on/live-try-on-modal";
import { Product360Modal } from "../interactive-3d/product-360-modal";

type ViewMode = "Circle" | "ROW -" | "Grid" | "Store";

const FALLBACK_PRODUCT_IMAGE = "https://images.unsplash.com/photo-1523381294911-8d3cead13475?q=80&w=600&auto=format&fit=crop";

interface ZedProEngineProps {
  sectionId?: string;
  settings?: Record<string, any>;
  globalSettings: GlobalThemeSettings;
  commerce: CommerceContext;
  onAddToCart?: (product: PublicProduct, variantId?: string, quantity?: number) => void;
  onOpenCart?: () => void;
  cartCount?: number;
}

export function ZedProEngine({
  settings = {},
  globalSettings,
  commerce,
  onAddToCart,
  onOpenCart,
  cartCount = 0,
}: ZedProEngineProps) {
  // ─────────────────────────────────────────────────────────────
  // 1. DATA BINDING: Store's real products without synthetic mocks
  // ─────────────────────────────────────────────────────────────
  const catalogProducts: (PublicProduct & { meta?: ZedProItemMeta })[] = useMemo(() => {
    if (commerce.products && commerce.products.length > 0) {
      return commerce.products.map((p) => {
        const images = p.images || [];
        const variants = p.variants || [];

        return {
          ...p,
          images,
          variants,
          meta: {
            fabricDetails: [
              p.description || "Crafted with premium materials and precise tailoring.",
              p.overview || "High durability and shape retention. Relaxed modern fit.",
            ],
            shippingNotice:
              settings?.shippingNotice ||
              "Estimated delivery 3-5 business days across Pakistan.",
            sizingTitle:
              p.name.toLowerCase().includes("hoodie")
                ? "Hoodie Sizing"
                : p.name.toLowerCase().includes("tee")
                ? "Tee Sizing"
                : p.name.toLowerCase().includes("cap")
                ? "Cap Sizing"
                : "Product Sizing",
            isSoldOut: p.stock !== undefined ? p.stock <= 0 : false,
          },
        };
      });
    }
    return [];
  }, [commerce.products, settings?.shippingNotice]);

  // ─────────────────────────────────────────────────────────────
  // 2. STATE MANAGEMENT
  // ─────────────────────────────────────────────────────────────
  const initialView = (settings?.defaultView as ViewMode) || "Circle";
  const [activeView, setActiveView] = useState<ViewMode>(initialView);
  const [selectedProduct, setSelectedProduct] = useState<(PublicProduct & { meta?: ZedProItemMeta }) | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [detailImageIndex, setDetailImageIndex] = useState<number>(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [isSizingAccordionOpen, setIsSizingAccordionOpen] = useState(false);
  const [hoveredProductId, setHoveredProductId] = useState<string | null>(null);
  const [focusedProductIndex, setFocusedProductIndex] = useState<number>(0);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [policyModal, setPolicyModal] = useState<"FAQ" | "Terms" | "Privacy" | null>(null);
  const [addedSuccessMessage, setAddedSuccessMessage] = useState(false);
  const [isTryOnOpen, setIsTryOnOpen] = useState(false);
  const [tryOnProduct, setTryOnProduct] = useState<(PublicProduct & { meta?: ZedProItemMeta }) | null>(null);
  const [is360ModalOpen, setIs360ModalOpen] = useState(false);
  const [modal360Product, setModal360Product] = useState<(PublicProduct & { meta?: ZedProItemMeta }) | null>(null);

  // Rotation physics state
  const [rotationAngle, setRotationAngle] = useState(0);
  const velocityRef = useRef(0);
  const isDraggingRef = useRef(false);
  const lastMousePosRef = useRef({ x: 0, y: 0 });
  const animFrameRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const focusedProduct = catalogProducts[focusedProductIndex] || catalogProducts[0];

  // ─────────────────────────────────────────────────────────────
  // 3. INERTIAL ROTATION & DAMPING PHYSICS LOOP
  // ─────────────────────────────────────────────────────────────
  useEffect(() => {
    let lastTime = performance.now();

    const loop = (time: number) => {
      const dt = Math.min((time - lastTime) / 1000, 0.1);
      lastTime = time;

      if (!isDraggingRef.current) {
        if (Math.abs(velocityRef.current) > 0.0001) {
          setRotationAngle((prev) => {
            const next = prev + velocityRef.current;
            return next;
          });
          velocityRef.current *= Math.pow(0.92, dt * 60);
        } else {
          velocityRef.current = 0;
          // Very subtle ambient drift when idle
          if (!hoveredProductId && !isDetailOpen) {
            setRotationAngle((prev) => prev + 0.0004);
          }
        }
      }

      animFrameRef.current = requestAnimationFrame(loop);
    };

    animFrameRef.current = requestAnimationFrame(loop);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [hoveredProductId, isDetailOpen]);

  // Update closest item to the right-anchored preview focal point
  useEffect(() => {
    if (catalogProducts.length === 0) return;
    const count = catalogProducts.length;
    const step = (Math.PI * 2) / count;

    // Normalizing angle to find the node positioned on the right (angle closest to 0 or 2PI)
    const normalized = ((-rotationAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    let closestIdx = Math.round(normalized / step) % count;
    if (closestIdx < 0) closestIdx += count;

    if (!hoveredProductId) {
      setFocusedProductIndex(closestIdx);
    }
  }, [rotationAngle, catalogProducts.length, hoveredProductId]);

  // Wheel handling for rotational inertia
  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      if (isDetailOpen) return;
      if (activeView === "Circle" || activeView === "ROW -") {
        e.preventDefault();
        const delta = e.deltaY || e.deltaX;
        const impulse = delta * 0.00045;
        velocityRef.current += impulse;
      }
    },
    [isDetailOpen, activeView]
  );

  // Mouse & Touch Dragging
  const handlePointerDown = (e: React.PointerEvent) => {
    if (isDetailOpen) return;
    isDraggingRef.current = true;
    lastMousePosRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current || isDetailOpen) return;
    const dx = e.clientX - lastMousePosRef.current.x;
    const dy = e.clientY - lastMousePosRef.current.y;
    lastMousePosRef.current = { x: e.clientX, y: e.clientY };

    const sensitivity = activeView === "ROW -" ? dy * 0.005 : (dx - dy) * 0.0035;
    velocityRef.current = sensitivity;
    setRotationAngle((prev) => prev + sensitivity);
  };

  const handlePointerUp = () => {
    isDraggingRef.current = false;
  };

  // ─────────────────────────────────────────────────────────────
  // 4. PRODUCT DETAIL MODAL / DRAWER HANDLERS
  // ─────────────────────────────────────────────────────────────
  const openProductDetail = (product: PublicProduct & { meta?: ZedProItemMeta }) => {
    setSelectedProduct(product);
    setDetailImageIndex(0);
    const defaultVar = product.variants?.[0]?.id || "";
    setSelectedVariantId(defaultVar);
    setIsDetailOpen(true);
  };

  const closeProductDetail = () => {
    setIsDetailOpen(false);
  };

  const handleDrawerAddToCart = () => {
    if (!selectedProduct) return;
    const varId = selectedVariantId || selectedProduct.variants?.[0]?.id;
    if (onAddToCart) {
      onAddToCart(selectedProduct, varId, 1);
    }
    setAddedSuccessMessage(true);
    setTimeout(() => setAddedSuccessMessage(false), 2500);
  };

  const brandTitle = settings?.brandTitle || commerce.store.name || "11Eleven Store";

  // ─────────────────────────────────────────────────────────────
  // 5. RENDER
  // ─────────────────────────────────────────────────────────────
  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      className="zed-pro-theme-root relative w-full h-screen min-h-[700px] overflow-hidden select-none"
      style={{
        backgroundColor: "#F4F3F0",
        color: "#000000",
        fontFamily: globalSettings.typography.bodyFont || "'Inter', sans-serif",
      }}
    >
      {/* ─────────────────────────────────────────────────────────────
          GLOBAL HEADER BAR (Fixed Top Overlay, z-50)
      ───────────────────────────────────────────────────────────── */}
      <header className="fixed top-0 left-0 right-0 z-50 px-8 py-5 flex items-center justify-between pointer-events-auto">
        {/* Left Section: Brand Logo */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setIsDetailOpen(false);
              setActiveView("Circle");
            }}
            className="text-left font-black tracking-tight text-lg text-black hover:opacity-80 transition-opacity"
          >
            {brandTitle}
          </button>
        </div>

        {/* Center Section: Floating Pill Button (Ask AI) */}
        <div className="flex items-center">
          <button
            onClick={() => setIsAiModalOpen(true)}
            className="group flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-[#141414] text-white hover:bg-black transition-all duration-200 shadow-md hover:scale-105 active:scale-95"
            title="Ask AI Concierge"
          >
            <div className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center">
              <Phone className="w-3 h-3 text-white fill-white" />
            </div>
            <span className="text-xs font-semibold tracking-wide">Ask AI</span>
          </button>
        </div>

        {/* Right Section: View Switcher + Cart Indicator */}
        <div className="flex items-center gap-6">
          {/* Layout View Switcher */}
          <nav className="flex items-center gap-1.5 text-xs font-medium">
            {(["Store", "ROW -", "Grid", "Circle"] as ViewMode[]).map((mode) => {
              const isActive = activeView === mode;
              return (
                <button
                  key={mode}
                  onClick={() => {
                    setActiveView(mode);
                    setIsDetailOpen(false);
                  }}
                  className={`px-3 py-1.5 rounded-full transition-all duration-200 ${
                    isActive
                      ? "bg-white text-black shadow-xs font-bold border border-black/10"
                      : "text-neutral-500 hover:text-black hover:bg-black/5"
                  }`}
                >
                  {mode}
                </button>
              );
            })}
          </nav>

          {/* Cart Indicator */}
          <button
            onClick={onOpenCart}
            className="flex items-center gap-2 text-xs font-semibold text-black hover:opacity-75 transition-opacity"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-black" />
            <span>Cart {cartCount}</span>
          </button>
        </div>
      </header>

      {/* ─────────────────────────────────────────────────────────────
          GLOBAL FOOTER BAR (Fixed Bottom Left, z-40)
      ───────────────────────────────────────────────────────────── */}
      <footer className="fixed bottom-6 left-8 z-40 flex items-center gap-5 text-xs text-neutral-500 font-medium pointer-events-auto">
        <button
          onClick={() => setPolicyModal("FAQ")}
          className="hover:text-black transition-colors"
        >
          FAQ
        </button>
        <button
          onClick={() => setPolicyModal("Terms")}
          className="hover:text-black transition-colors"
        >
          Terms
        </button>
        <button
          onClick={() => setPolicyModal("Privacy")}
          className="hover:text-black transition-colors"
        >
          Privacy
        </button>
      </footer>

      {/* ─────────────────────────────────────────────────────────────
          CATALOG VIEWS OR AUTHENTIC EMPTY STATE
      ───────────────────────────────────────────────────────────── */}
      {catalogProducts.length === 0 ? (
        <div className="relative w-full h-full flex flex-col items-center justify-center p-6 text-center z-20">
          <div className="w-16 h-16 rounded-2xl bg-neutral-200/80 border border-neutral-300 flex items-center justify-center mb-4 text-neutral-800">
            <Package className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-neutral-900 tracking-tight">No Products Published Yet</h2>
          <p className="text-sm text-neutral-600 max-w-md mt-1.5 leading-relaxed">
            Publish products in your dashboard to showcase them in the interactive storefront engine.
          </p>
        </div>
      ) : (
        <>
          {/* ─────────────────────────────────────────────────────────────
              VIEW MODE 1: "CIRCLE" VIEW INTERACTIVE ENGINE
          ───────────────────────────────────────────────────────────── */}
          {activeView === "Circle" && (
            <div className="relative w-full h-full flex items-center justify-center">
          {/* Subtle architectural guide ring */}
          <div
            className="absolute rounded-full border border-black/5 pointer-events-none"
            style={{
              width: "min(68vmin, 680px)",
              height: "min(68vmin, 680px)",
            }}
          />

          {/* Circular Nodes Engine */}
          <div
            className={`relative transition-all duration-700 ease-out ${
              isDetailOpen
                ? "opacity-20 scale-90 pointer-events-none blur-xs"
                : "opacity-100 scale-100"
            }`}
            style={{
              width: "min(72vmin, 720px)",
              height: "min(72vmin, 720px)",
            }}
          >
            {catalogProducts.map((prod, index) => {
              const count = catalogProducts.length;
              const angle = rotationAngle + (index * 2 * Math.PI) / count;
              const radius = 280; // pixels radius for standard viewport

              // Calculate (x, y) relative to center
              const x = Math.cos(angle) * radius;
              const y = Math.sin(angle) * radius;

              const isHovered = hoveredProductId === prod.id;
              const isFront = !isHovered;

              const frontImg = prod.images[0]?.url || FALLBACK_PRODUCT_IMAGE;
              const backImg = prod.images[1]?.url || prod.images[0]?.url || FALLBACK_PRODUCT_IMAGE;

              return (
                <div
                  key={prod.id}
                  onMouseEnter={() => {
                    setHoveredProductId(prod.id);
                    setFocusedProductIndex(index);
                  }}
                  onMouseLeave={() => setHoveredProductId(null)}
                  onClick={() => openProductDetail(prod)}
                  className="absolute cursor-pointer transform -translate-x-1/2 -translate-y-1/2 group transition-transform duration-300"
                  style={{
                    left: `calc(50% + ${x}px)`,
                    top: `calc(50% + ${y}px)`,
                    zIndex: isHovered ? 30 : 10,
                  }}
                >
                  {/* Garment Image with Smooth Flip / Cross-Fade */}
                  <div className="relative w-24 h-24 md:w-28 md:h-28 flex items-center justify-center group-hover:scale-125 transition-transform duration-300">
                    {/* Front Image */}
                    <img
                      src={frontImg}
                      alt={prod.name}
                      className={`absolute w-full h-full object-contain filter drop-shadow-md transition-opacity duration-300 ${
                        isFront ? "opacity-100" : "opacity-0"
                      }`}
                      draggable={false}
                    />

                    {/* Back Image (Hover Flip) */}
                    <img
                      src={backImg}
                      alt={`${prod.name} back view`}
                      className={`absolute w-full h-full object-contain filter drop-shadow-md transition-opacity duration-300 ${
                        !isFront ? "opacity-100" : "opacity-0"
                      }`}
                      draggable={false}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* DYNAMIC RIGHT-ANCHORED HOVER PREVIEW CARD */}
          {!isDetailOpen && focusedProduct && (
            <aside
              className="fixed right-8 top-1/2 -translate-y-1/2 z-40 transition-all duration-300 ease-out"
              style={{
                width: "360px",
                maxWidth: "calc(100vw - 32px)",
              }}
            >
              <div
                className="rounded-[20px] p-5 flex items-center justify-between shadow-2xl transition-all duration-300"
                style={{
                  backgroundColor: "#141414",
                  color: "#FFFFFF",
                }}
              >
                {/* Left Sub-panel */}
                <div className="flex-1 pr-4 min-w-0">
                  <h3 className="text-sm font-semibold tracking-tight text-white line-clamp-2 leading-snug">
                    {focusedProduct.name}
                  </h3>
                  <div className="mt-2 text-xs font-medium text-neutral-600">
                    {focusedProduct.meta?.isSoldOut ? (
                      <span className="text-neutral-500 font-bold uppercase tracking-wider text-[11px]">
                        Sold Out
                      </span>
                    ) : (
                      <span className="text-neutral-200">
                        ${focusedProduct.price.toFixed(2)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Right Sub-panel: Enclosure box + Open pill */}
                <div className="relative flex items-center gap-3 shrink-0">
                  <div className="relative w-16 h-16 rounded-xl bg-neutral-200/90 p-1 flex items-center justify-center overflow-hidden shadow-inner">
                    <img
                      src={focusedProduct.images[0]?.url || FALLBACK_PRODUCT_IMAGE}
                      alt={focusedProduct.name}
                      className="w-full h-full object-contain drop-shadow-sm"
                    />
                  </div>

                  <button
                    onClick={() => openProductDetail(focusedProduct)}
                    disabled={focusedProduct.meta?.isSoldOut}
                    className={`px-4 py-2 rounded-full text-xs font-semibold tracking-wide transition-all duration-200 shadow-sm ${
                      focusedProduct.meta?.isSoldOut
                        ? "bg-neutral-800 text-neutral-500 cursor-not-allowed"
                        : "bg-white text-black hover:bg-neutral-200 active:scale-95"
                    }`}
                  >
                    {focusedProduct.meta?.isSoldOut ? "Sold Out" : "Open"}
                  </button>
                </div>
              </div>
            </aside>
          )}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          VIEW MODE 2: "ROW -" VERTICAL CURVED ARC VIEW
      ───────────────────────────────────────────────────────────── */}
      {activeView === "ROW -" && (
        <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
          {/* Vertical Arc Track on Left-Center */}
          <div className="absolute left-[20%] top-0 bottom-0 w-[480px] pointer-events-auto">
            <div className="relative w-full h-full">
              {catalogProducts.map((prod, index) => {
                const total = catalogProducts.length;
                const offset = ((index - (focusedProductIndex % total) + total + total / 2) % total) - total / 2;
                const yPos = 50 + offset * 28; // percentage
                const xOffset = Math.sin((yPos / 100) * Math.PI) * 120; // curvature
                const isCentered = Math.abs(offset) < 0.6;

                return (
                  <div
                    key={prod.id}
                    onClick={() => {
                      setFocusedProductIndex(index);
                      openProductDetail(prod);
                    }}
                    onMouseEnter={() => {
                      setFocusedProductIndex(index);
                      setHoveredProductId(prod.id);
                    }}
                    onMouseLeave={() => setHoveredProductId(null)}
                    className="absolute cursor-pointer transform -translate-x-1/2 -translate-y-1/2 transition-all duration-500 ease-out group"
                    style={{
                      left: `calc(50% + ${xOffset}px)`,
                      top: `${yPos}%`,
                      opacity: Math.abs(offset) > 2.5 ? 0.2 : 1,
                      transform: `translate(-50%, -50%) scale(${isCentered ? 1.4 : 0.85})`,
                      zIndex: isCentered ? 30 : 10,
                    }}
                  >
                    <div className="w-36 h-36 flex items-center justify-center">
                      <img
                        src={
                          hoveredProductId === prod.id && prod.images[1]
                            ? prod.images[1].url
                            : prod.images[0]?.url || FALLBACK_PRODUCT_IMAGE
                        }
                        alt={prod.name}
                        className="w-full h-full object-contain drop-shadow-md transition-transform duration-300 group-hover:scale-110"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Fixed Right Preview Card */}
          {!isDetailOpen && focusedProduct && (
            <aside
              className="fixed right-8 top-1/2 -translate-y-1/2 z-40 transition-all duration-300"
              style={{ width: "360px", maxWidth: "calc(100vw - 32px)" }}
            >
              <div
                className="rounded-[20px] p-5 flex items-center justify-between shadow-2xl"
                style={{ backgroundColor: "#141414", color: "#FFFFFF" }}
              >
                <div className="flex-1 pr-4 min-w-0">
                  <h3 className="text-sm font-semibold tracking-tight text-white line-clamp-2">
                    {focusedProduct.name}
                  </h3>
                  <div className="mt-2 text-xs font-medium text-neutral-600">
                    {focusedProduct.meta?.isSoldOut ? (
                      <span className="text-neutral-500 uppercase font-bold text-[11px]">
                        Sold Out
                      </span>
                    ) : (
                      <span>${focusedProduct.price.toFixed(2)}</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="w-16 h-16 rounded-xl bg-neutral-900 border border-neutral-800 p-1 flex items-center justify-center">
                    <img
                      src={focusedProduct.images[0]?.url}
                      alt={focusedProduct.name}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setModal360Product(focusedProduct);
                      setIs360ModalOpen(true);
                    }}
                    aria-label={`360 view for ${focusedProduct.name}`}
                    className="px-3 py-2 rounded-full text-xs font-semibold bg-neutral-800 text-white hover:bg-neutral-700 transition-all border border-neutral-700 flex items-center gap-1 active:scale-95 cursor-pointer"
                  >
                    <RotateCw className="w-3 h-3 text-emerald-400" />
                    360°
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setTryOnProduct(focusedProduct);
                      setIsTryOnOpen(true);
                    }}
                    aria-label={`Virtual Try-On for ${focusedProduct.name}`}
                    className="px-3 py-2 rounded-full text-xs font-semibold bg-neutral-800 text-white hover:bg-neutral-700 transition-all border border-neutral-700 flex items-center gap-1 active:scale-95 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3 text-amber-400" />
                    Try
                  </button>
                  <button
                    onClick={() => openProductDetail(focusedProduct)}
                    disabled={focusedProduct.meta?.isSoldOut}
                    className="px-4 py-2 rounded-full text-xs font-semibold bg-white text-black hover:bg-neutral-200 transition-all active:scale-95 cursor-pointer"
                  >
                    Open
                  </button>
                </div>
              </div>
            </aside>
          )}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          VIEW MODE 3: "GRID" MINIMALIST ARCHITECTURAL FASHION GRID
      ───────────────────────────────────────────────────────────── */}
      {activeView === "Grid" && (
        <div className="w-full h-full overflow-y-auto pt-24 pb-20 px-8 max-w-7xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {catalogProducts.map((prod) => {
              const isHovered = hoveredProductId === prod.id;
              return (
                <div
                  key={prod.id}
                  onClick={() => openProductDetail(prod)}
                  onMouseEnter={() => setHoveredProductId(prod.id)}
                  onMouseLeave={() => setHoveredProductId(null)}
                  className="group cursor-pointer rounded-2xl bg-white/40 p-4 border border-black/5 hover:border-black/20 hover:bg-white transition-all duration-300 flex flex-col"
                >
                  <div className="aspect-square relative w-full flex items-center justify-center overflow-hidden mb-3">
                    <img
                      src={prod.images[0]?.url || FALLBACK_PRODUCT_IMAGE}
                      alt={prod.name}
                      className={`absolute w-full h-full object-contain transition-opacity duration-300 ${
                        isHovered && prod.images[1] ? "opacity-0" : "opacity-100"
                      }`}
                    />
                    {prod.images[1] && (
                      <img
                        src={prod.images[1].url}
                        alt={`${prod.name} back`}
                        className={`absolute w-full h-full object-contain transition-opacity duration-300 ${
                          isHovered ? "opacity-100" : "opacity-0"
                        }`}
                      />
                    )}
                  </div>
                  <div className="flex items-start justify-between gap-2 mt-auto">
                    <div>
                      <h4 className="text-xs font-bold text-black group-hover:underline">
                        {prod.name}
                      </h4>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        {prod.meta?.isSoldOut ? "Sold Out" : `$${prod.price.toFixed(2)}`}
                      </p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openProductDetail(prod);
                      }}
                      className="px-3 py-1 rounded-full text-[11px] font-semibold bg-[#141414] text-white hover:bg-black transition-all"
                    >
                      Open
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          VIEW MODE 4: "STORE" EDITORIAL LOOKBOOK SHOWCASE
      ───────────────────────────────────────────────────────────── */}
      {activeView === "Store" && (
        <div className="w-full h-full overflow-y-auto pt-24 pb-24 px-8 max-w-6xl mx-auto space-y-16">
          {/* Spotlight Hero Piece */}
          <div className="bg-[#141414] text-white rounded-3xl p-8 md:p-12 flex flex-col md:flex-row items-center justify-between gap-8 shadow-xl">
            <div className="max-w-md space-y-4">
              <span className="text-[11px] uppercase tracking-widest text-neutral-600 font-bold block">
                Signature Capsule Release
              </span>
              <h2 className="text-3xl md:text-4xl font-black tracking-tight text-white leading-tight">
                {catalogProducts[0]?.name}
              </h2>
              <p className="text-sm text-neutral-700 leading-relaxed">
                {catalogProducts[0]?.meta?.fabricDetails[0]}
              </p>
              <div className="pt-2 flex items-center gap-3">
                <button
                  onClick={() => openProductDetail(catalogProducts[0])}
                  className="px-6 py-3 rounded-full bg-white text-black font-bold text-xs uppercase tracking-wider hover:bg-neutral-200 transition-all shadow-md active:scale-95"
                >
                  Explore Piece — ${catalogProducts[0]?.price.toFixed(2)}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModal360Product(catalogProducts[0]);
                    setIs360ModalOpen(true);
                  }}
                  className="px-5 py-3 rounded-full bg-neutral-900 border border-neutral-700 text-white font-bold text-xs uppercase tracking-wider hover:bg-neutral-800 transition-all shadow-md flex items-center gap-1.5 active:scale-95 cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5 text-emerald-400" />
                  360°
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTryOnProduct(catalogProducts[0]);
                    setIsTryOnOpen(true);
                  }}
                  className="px-5 py-3 rounded-full bg-neutral-900 border border-neutral-700 text-white font-bold text-xs uppercase tracking-wider hover:bg-neutral-800 transition-all shadow-md flex items-center gap-1.5 active:scale-95 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  Try On
                </button>
              </div>
            </div>
            <div className="w-72 h-72 md:w-80 md:h-80 flex items-center justify-center">
              <img
                src={catalogProducts[0]?.images[0]?.url}
                alt={catalogProducts[0]?.name}
                className="w-full h-full object-contain drop-shadow-2xl hover:scale-105 transition-transform duration-300"
              />
            </div>
          </div>

          {/* Capsule Collection Carousel Row */}
          <div>
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-black tracking-tight text-black">
                Permanent Studio Inventory
              </h3>
              <span className="text-xs text-neutral-500 font-medium">
                {catalogProducts.length} Crafted Silhouettes
              </span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
              {catalogProducts.slice(1, 9).map((item) => (
                <div
                  key={item.id}
                  onClick={() => openProductDetail(item)}
                  className="cursor-pointer group rounded-2xl bg-white/60 p-4 border border-black/5 hover:border-black/20 hover:bg-white transition-all duration-300 relative"
                >
                  <div className="absolute top-3 right-3 z-10">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setTryOnProduct(item);
                        setIsTryOnOpen(true);
                      }}
                      aria-label={`Virtual Try-On for ${item.name}`}
                      className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-neutral-900/80 hover:bg-black text-white backdrop-blur-xs flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Sparkles className="w-2.5 h-2.5 text-amber-400" />
                      Try On
                    </button>
                  </div>
                  <div className="aspect-square w-full flex items-center justify-center mb-3">
                    <img
                      src={item.images[0]?.url}
                      alt={item.name}
                      className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <h4 className="text-xs font-bold text-black line-clamp-1">{item.name}</h4>
                  <p className="text-xs text-neutral-500 mt-1">
                    {item.meta?.isSoldOut ? "Sold Out" : `$${item.price.toFixed(2)}`}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  )}

      {/* ─────────────────────────────────────────────────────────────
          PRODUCT DETAIL VIEW (Slide-Over Drawer & Focused View)
      ───────────────────────────────────────────────────────────── */}
      {isDetailOpen && selectedProduct && (
        <div className="fixed inset-0 z-50 flex pointer-events-auto">
          {/* Left Canvas: Large High-Resolution Visual Showcase */}
          <div
            onClick={closeProductDetail}
            className="flex-1 relative flex flex-col items-center justify-center p-8 cursor-default"
          >
            {/* Centered Large High-Res Product Image */}
            <div className="relative w-80 h-80 md:w-96 md:h-96 flex items-center justify-center transition-all duration-500 ease-out">
              <img
                src={
                  selectedProduct.images[detailImageIndex]?.url ||
                  selectedProduct.images[0]?.url ||
                  FALLBACK_PRODUCT_IMAGE
                }
                alt={selectedProduct.name}
                className="w-full h-full object-contain filter drop-shadow-xl"
              />
            </div>

            {/* Bottom Thumbnail Switcher (Front/Back) */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-3 bg-white/80 backdrop-blur-md px-3 py-2 rounded-2xl border border-black/10 shadow-lg"
            >
              {selectedProduct.images.slice(0, 2).map((img, idx) => {
                const isActive = detailImageIndex === idx;
                return (
                  <button
                    key={img.id || idx}
                    onClick={() => setDetailImageIndex(idx)}
                    className={`w-14 h-14 rounded-xl overflow-hidden p-1 bg-white transition-all duration-200 ${
                      isActive
                        ? "border-2 border-black scale-105 shadow-md"
                        : "border border-black/10 opacity-60 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={img.url}
                      alt={`Thumbnail ${idx}`}
                      className="w-full h-full object-contain"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Drawer Panel: Obsidian Overlay Panel */}
          <aside
            className="w-[420px] max-w-[92vw] h-full p-6 md:p-8 flex flex-col shadow-2xl overflow-y-auto animate-in slide-in-from-right duration-300"
            style={{
              backgroundColor: "#141414",
              color: "#FFFFFF",
              borderTopLeftRadius: "24px",
              borderBottomLeftRadius: "24px",
            }}
          >
            {/* Header & Close Action */}
            <div className="flex items-center justify-between pb-4 border-b border-neutral-800">
              <h2 className="text-base font-bold text-white tracking-tight">
                {selectedProduct.name}
              </h2>
              <button
                onClick={closeProductDetail}
                className="group flex items-center gap-2 px-3 py-1.5 rounded-full bg-neutral-900 border border-neutral-800 hover:bg-neutral-800 transition-all text-xs font-semibold text-white"
              >
                <span>Close</span>
                <div className="w-4 h-4 rounded-full bg-neutral-800 overflow-hidden flex items-center justify-center">
                  <X className="w-2.5 h-2.5 text-neutral-400" />
                </div>
              </button>
            </div>

            {/* Price Line */}
            <div className="py-4">
              <span className="text-xl font-bold text-white tracking-tight">
                {selectedProduct.meta?.isSoldOut
                  ? "Sold Out"
                  : `$${selectedProduct.price.toFixed(2)}`}
              </span>
            </div>

            {/* Description Block */}
            <div className="space-y-3 text-xs leading-relaxed text-neutral-300 pb-6 border-b border-neutral-800">
              {selectedProduct.meta?.fabricDetails.map((para, i) => (
                <p key={i}>{para}</p>
              ))}

              {/* Demand / Shipping Notice Banner Callout */}
              <div className="p-3.5 rounded-xl bg-neutral-900/80 border border-neutral-800 text-neutral-300 text-[11px] font-medium leading-relaxed">
                {selectedProduct.meta?.shippingNotice}
              </div>
            </div>

            {/* Variant Selector (Size Option Group) */}
            <div className="py-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                  {selectedProduct.meta?.sizingTitle || "Sizing"}
                </span>
                <button
                  onClick={() => setIsSizingAccordionOpen(!isSizingAccordionOpen)}
                  className="text-xs text-neutral-400 hover:text-white flex items-center gap-1 font-mono"
                >
                  {isSizingAccordionOpen ? "-" : "+"}
                </button>
              </div>

              {/* Size guide collapsible details */}
              {isSizingAccordionOpen && (
                <div className="p-3 rounded-lg bg-neutral-900 text-[11px] text-neutral-400 space-y-1">
                  <div>True to size relaxed streetwear fit.</div>
                  <div>Model is 6'1" wearing size L for structured drape.</div>
                </div>
              )}

              {/* Size Selection Buttons */}
              <div className="grid grid-cols-6 gap-1.5 pt-1">
                {selectedProduct.variants && selectedProduct.variants.length > 0 ? (
                  selectedProduct.variants.map((v) => {
                    const isSelected = selectedVariantId === v.id;
                    return (
                      <button
                        key={v.id}
                        onClick={() => setSelectedVariantId(v.id)}
                        className={`h-9 rounded-full text-xs font-bold transition-all duration-200 ${
                          isSelected
                            ? "bg-white text-black shadow-xs"
                            : "bg-neutral-900 text-neutral-300 border border-neutral-800 hover:border-neutral-600"
                        }`}
                      >
                        {v.name}
                      </button>
                    );
                  })
                ) : (
                  ["XS", "S", "M", "L", "XL", "2XL"].map((sz) => (
                    <button
                      key={sz}
                      onClick={() => setSelectedVariantId(sz)}
                      className={`h-9 rounded-full text-xs font-bold transition-all duration-200 ${
                        selectedVariantId === sz
                          ? "bg-white text-black shadow-xs"
                          : "bg-neutral-900 text-neutral-300 border border-neutral-800 hover:border-neutral-600"
                      }`}
                    >
                      {sz}
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Call-To-Action (Add to Cart & Virtual Try-On) */}
            <div className="mt-auto pt-6 space-y-3">
              {addedSuccessMessage && (
                <div className="p-2.5 rounded-xl bg-[#141414] border border-neutral-700 text-[#e9e9e0] text-xs font-semibold flex items-center justify-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#e9e9e0]" />
                  Item added to your cart
                </div>
              )}

              <button
                onClick={handleDrawerAddToCart}
                disabled={selectedProduct.meta?.isSoldOut}
                className={`w-full py-3.5 rounded-full text-xs font-bold uppercase tracking-wider transition-all duration-200 shadow-md ${
                  selectedProduct.meta?.isSoldOut
                    ? "bg-neutral-800 text-neutral-500 cursor-not-allowed"
                    : "bg-white text-black hover:bg-neutral-200 active:scale-[0.98]"
                }`}
              >
                {selectedProduct.meta?.isSoldOut ? "Sold Out" : "Add to Cart"}
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setModal360Product(selectedProduct);
                    setIs360ModalOpen(true);
                  }}
                  className="w-full py-3 rounded-full text-xs font-bold uppercase tracking-wider transition-all duration-200 border border-neutral-700 bg-neutral-900 text-white hover:bg-neutral-800 flex items-center justify-center gap-1.5 active:scale-[0.98] shadow-sm cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5 text-emerald-400" />
                  360° Studio
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTryOnProduct(selectedProduct);
                    setIsTryOnOpen(true);
                  }}
                  className="w-full py-3 rounded-full text-xs font-bold uppercase tracking-wider transition-all duration-200 border border-neutral-700 bg-neutral-900 text-white hover:bg-neutral-800 flex items-center justify-center gap-1.5 active:scale-[0.98] shadow-sm cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  Try-On
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          ASK AI MODAL DIALOG
      ───────────────────────────────────────────────────────────── */}
      {isAiModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            className="w-full max-w-md rounded-2xl p-6 shadow-2xl relative space-y-4"
            style={{ backgroundColor: "#141414", color: "#FFFFFF" }}
          >
            <button
              onClick={() => setIsAiModalOpen(false)}
              className="absolute top-4 right-4 text-neutral-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Ask AI Shopping Concierge</h3>
                <p className="text-[11px] text-neutral-400">
                  Instant sizing, styling advice, and fabric guidance
                </p>
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-neutral-900 border border-neutral-800 text-xs text-neutral-300 space-y-2">
              <p className="font-semibold text-white">Suggested questions:</p>
              <button
                onClick={() => {
                  alert("Zed Pro garments are true-to-size with a relaxed, boxy streetwear drape. For an oversized fit, select one size up.");
                }}
                className="w-full text-left p-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs transition-colors"
              >
                "How do 11Eleven hoodies fit compared to standard sizing?"
              </button>
              <button
                onClick={() => {
                  alert("Crafted in Portugal from 500gsm organic long-staple cotton, compact ring spun for zero pilling.");
                }}
                className="w-full text-left p-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs transition-colors"
              >
                "Tell me about the 500gsm fabric density and origin."
              </button>
            </div>
            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setIsAiModalOpen(false)}
                className="px-4 py-2 rounded-full bg-white text-black text-xs font-bold hover:bg-neutral-200 transition-all"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          LEGAL & POLICY MODAL (FAQ, Terms, Privacy)
      ───────────────────────────────────────────────────────────── */}
      {policyModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            className="w-full max-w-lg rounded-2xl p-6 shadow-2xl relative space-y-4"
            style={{ backgroundColor: "#141414", color: "#FFFFFF" }}
          >
            <button
              onClick={() => setPolicyModal(null)}
              className="absolute top-4 right-4 text-neutral-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
            <h3 className="text-base font-bold text-white tracking-tight">{policyModal}</h3>
            <div className="text-xs text-neutral-300 leading-relaxed max-h-72 overflow-y-auto space-y-3 pr-2">
              {policyModal === "FAQ" && (
                <>
                  <p><strong>Shipping Times:</strong> Due to artisanal micro-batch production, custom pieces dispatch in 4-7 weeks.</p>
                  <p><strong>Returns:</strong> Unworn items with original security tags are eligible for exchange within 14 days of receipt.</p>
                  <p><strong>Fabric Origin:</strong> 100% organic cotton harvested sustainably and spun in Portugal.</p>
                </>
              )}
              {policyModal === "Terms" && (
                <>
                  <p>By placing an order on {brandTitle}, you acknowledge the pre-order fulfillment timeline specified on each item.</p>
                  <p>Orders are dispatched directly via registered insured couriers with end-to-end tracking.</p>
                </>
              )}
              {policyModal === "Privacy" && (
                <>
                  <p>We respect customer privacy. We do not sell or monetize personal customer details.</p>
                  <p>All transactions are secured with industry standard end-to-end encrypted payment providers.</p>
                </>
              )}
            </div>
            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setPolicyModal(null)}
                className="px-4 py-2 rounded-full bg-white text-black text-xs font-bold hover:bg-neutral-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Real-time in-browser Virtual Try-On Modal */}
      {tryOnProduct && (
        <LiveTryOnModal
          isOpen={isTryOnOpen}
          onClose={() => {
            setIsTryOnOpen(false);
            setTryOnProduct(null);
          }}
          product={tryOnProduct}
          selectedVariantId={selectedVariantId || tryOnProduct.variants?.[0]?.id}
          onSelectVariant={(varId) => setSelectedVariantId(varId)}
          onAddToCart={(prod, varId, qty) => {
            if (onAddToCart) {
              onAddToCart(prod, varId, qty);
            }
            setIsTryOnOpen(false);
            setTryOnProduct(null);
          }}
          currency="PKR"
        />
      )}

      {/* Interactive 360° Studio Modal */}
      {modal360Product && (
        <Product360Modal
          isOpen={is360ModalOpen}
          onClose={() => {
            setIs360ModalOpen(false);
            setModal360Product(null);
          }}
          product={modal360Product}
          onAddToCart={onAddToCart}
          currency="PKR"
        />
      )}
    </div>
  );
}
