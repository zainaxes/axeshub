"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { PublicProduct, PublicProductVariant } from "@/lib/types";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";
import { CommerceContext } from "@/lib/theme-engine/bindings";
import { ZedProItemMeta } from "@/lib/theme-engine/zed-pro-catalog";
import {
  Phone,
  Camera,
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
import { showFeedback } from "@/components/ui/feedback";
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

  const brandTitle = settings?.brandTitle || commerce.store.name || "Axes Hub Boutique";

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
        backgroundColor: "#f7f6f2",
        color: "#1a1917",
        fontFamily: globalSettings.typography.bodyFont || "inherit",
      }}
    >
      {/* GLOBAL HEADER BAR (Fixed Top Overlay, z-50) */}
      <header className="fixed top-0 left-0 right-0 z-50 px-6 sm:px-8 py-4 flex items-center justify-between pointer-events-auto">
        {/* Left Section: Brand Logo */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setIsDetailOpen(false);
              setActiveView("Circle");
            }}
            className="text-left font-semibold tracking-tight text-lg text-[#1a1917] hover:opacity-80 transition-opacity"
          >
            {brandTitle}
          </button>
        </div>

        {/* Center Section: Ask Concierge Pill */}
        <div className="flex items-center">
          <button
            onClick={() => setIsAiModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#161513] text-[#efe9de] border border-[#262421] hover:bg-[#2c2a27] transition-colors shadow-sm"
            title="Ask shopping concierge"
          >
            <div className="w-5 h-5 rounded-full bg-[#262421] flex items-center justify-center">
              <Phone className="w-3 h-3 text-[#efe9de]" strokeWidth={1.5} />
            </div>
            <span className="text-xs font-medium">Ask concierge</span>
          </button>
        </div>

        {/* Right Section: View Switcher + Cart Indicator */}
        <div className="flex items-center gap-4 sm:gap-6">
          {/* Layout View Switcher */}
          <nav className="hidden sm:flex items-center gap-1.5 text-xs font-medium">
            {(["Store", "ROW -", "Grid", "Circle"] as ViewMode[]).map((mode) => {
              const isActive = activeView === mode;
              return (
                <button
                  key={mode}
                  onClick={() => {
                    setActiveView(mode);
                    setIsDetailOpen(false);
                  }}
                  className={`px-3 py-1.5 rounded-full transition-colors ${
                    isActive
                      ? "bg-[#fdfcf9] text-[#1a1917] font-semibold border border-[#dcd9cf]"
                      : "text-[#5c5952] hover:text-[#1a1917] hover:bg-[#efeee8]"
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
            className="flex items-center gap-2 text-xs font-semibold text-[#1a1917] hover:opacity-75 transition-opacity tabular-nums"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-[#1a1917]" strokeWidth={1.5} />
            <span>Cart {cartCount}</span>
          </button>
        </div>
      </header>

      {/* GLOBAL FOOTER BAR (Fixed Bottom Left, z-40) */}
      <footer className="fixed bottom-6 left-8 z-40 flex items-center gap-5 text-xs text-[#5c5952] font-medium pointer-events-auto">
        <button
          onClick={() => setPolicyModal("FAQ")}
          className="hover:text-[#1a1917] transition-colors"
        >
          FAQ
        </button>
        <button
          onClick={() => setPolicyModal("Terms")}
          className="hover:text-[#1a1917] transition-colors"
        >
          Terms
        </button>
        <button
          onClick={() => setPolicyModal("Privacy")}
          className="hover:text-[#1a1917] transition-colors"
        >
          Privacy
        </button>
      </footer>

      {/* CATALOG VIEWS OR AUTHENTIC EMPTY STATE */}
      {catalogProducts.length === 0 ? (
        <div className="relative w-full h-full flex flex-col items-center justify-center p-6 text-center z-20">
          <div className="w-16 h-16 rounded-lg bg-[#efeee8] border border-[#dcd9cf] flex items-center justify-center mb-4 text-[#5c5952]">
            <Package className="w-8 h-8" strokeWidth={1.5} />
          </div>
          <h2 className="text-xl font-semibold text-[#1a1917] tracking-tight">No products published yet</h2>
          <p className="text-sm text-[#5c5952] max-w-md mt-1.5 leading-relaxed">
            Publish products in your dashboard to showcase them in the interactive storefront engine.
          </p>
        </div>
      ) : (
        <>
          {/* VIEW MODE 1: "CIRCLE" VIEW INTERACTIVE ENGINE */}
          {activeView === "Circle" && (
            <div className="relative w-full h-full flex items-center justify-center">
              {/* Architectural guide ring */}
              <div
                className="absolute rounded-full border border-[#dcd9cf] pointer-events-none"
                style={{
                  width: "min(68vmin, 680px)",
                  height: "min(68vmin, 680px)",
                }}
              />

              {/* Circular Nodes Engine */}
              <div
                className={`relative transition-opacity duration-300 ${
                  isDetailOpen
                    ? "opacity-20 pointer-events-none"
                    : "opacity-100"
                }`}
                style={{
                  width: "min(72vmin, 720px)",
                  height: "min(72vmin, 720px)",
                }}
              >
                {catalogProducts.map((prod, index) => {
                  const count = catalogProducts.length;
                  const angle = rotationAngle + (index * 2 * Math.PI) / count;
                  const radius = 280;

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
                      className="absolute cursor-pointer transform -translate-x-1/2 -translate-y-1/2 group"
                      style={{
                        left: `calc(50% + ${x}px)`,
                        top: `calc(50% + ${y}px)`,
                        zIndex: isHovered ? 30 : 10,
                      }}
                    >
                      <div className="relative w-24 h-24 md:w-28 md:h-28 flex items-center justify-center">
                        <img
                          src={frontImg}
                          alt={prod.name}
                          className={`absolute w-full h-full object-contain transition-opacity duration-200 ${
                            isFront ? "opacity-100" : "opacity-0"
                          }`}
                          draggable={false}
                        />
                        <img
                          src={backImg}
                          alt={`${prod.name} back view`}
                          className={`absolute w-full h-full object-contain transition-opacity duration-200 ${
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
                  className="fixed right-8 top-1/2 -translate-y-1/2 z-40"
                  style={{
                    width: "360px",
                    maxWidth: "calc(100vw - 32px)",
                  }}
                >
                  <div
                    className="rounded-xl p-5 flex items-center justify-between shadow-xl border border-[#262421]"
                    style={{
                      backgroundColor: "#161513",
                      color: "#efe9de",
                    }}
                  >
                    <div className="flex-1 pr-4 min-w-0">
                      <h3 className="text-sm font-semibold tracking-tight text-[#efe9de] line-clamp-2 leading-snug">
                        {focusedProduct.name}
                      </h3>
                      <div className="mt-2 text-xs font-medium text-[#b0a99d] font-mono tabular-nums">
                        {focusedProduct.meta?.isSoldOut ? (
                          <span className="text-[#b0a99d] font-semibold">
                            Sold out
                          </span>
                        ) : (
                          <span className="text-[#efe9de]">
                            PKR {focusedProduct.price.toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="relative flex items-center gap-3 shrink-0">
                      <div className="relative w-16 h-16 rounded-lg bg-[#efeee8] p-1 flex items-center justify-center overflow-hidden">
                        <img
                          src={focusedProduct.images[0]?.url || FALLBACK_PRODUCT_IMAGE}
                          alt={focusedProduct.name}
                          className="w-full h-full object-contain"
                        />
                      </div>

                      <button
                        onClick={() => openProductDetail(focusedProduct)}
                        disabled={focusedProduct.meta?.isSoldOut}
                        className={`px-4 py-2 rounded-full text-xs font-medium transition-colors ${
                          focusedProduct.meta?.isSoldOut
                            ? "bg-[#262421] text-[#8e887d] cursor-not-allowed"
                            : "bg-[#fdfcf9] text-[#1a1917] hover:bg-[#efeee8] cursor-pointer"
                        }`}
                      >
                        {focusedProduct.meta?.isSoldOut ? "Sold out" : "Open"}
                      </button>
                    </div>
                  </div>
                </aside>
              )}
            </div>
          )}

          {/* VIEW MODE 2: "ROW -" VERTICAL CURVED ARC VIEW */}
          {activeView === "ROW -" && (
            <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
              <div className="absolute left-[20%] top-0 bottom-0 w-[480px] pointer-events-auto">
                <div className="relative w-full h-full">
                  {catalogProducts.map((prod, index) => {
                    const total = catalogProducts.length;
                    const offset = ((index - (focusedProductIndex % total) + total + total / 2) % total) - total / 2;
                    const yPos = 50 + offset * 28;
                    const xOffset = Math.sin((yPos / 100) * Math.PI) * 120;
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
                        className="absolute cursor-pointer transform -translate-x-1/2 -translate-y-1/2 transition-opacity duration-300 group"
                        style={{
                          left: `calc(50% + ${xOffset}px)`,
                          top: `${yPos}%`,
                          opacity: Math.abs(offset) > 2.5 ? 0.25 : 1,
                          transform: `translate(-50%, -50%) scale(${isCentered ? 1.3 : 0.88})`,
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
                            className="w-full h-full object-contain"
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
                  className="fixed right-8 top-1/2 -translate-y-1/2 z-40"
                  style={{ width: "360px", maxWidth: "calc(100vw - 32px)" }}
                >
                  <div
                    className="rounded-xl p-5 flex flex-col gap-4 shadow-xl border border-[#262421]"
                    style={{ backgroundColor: "#161513", color: "#efe9de" }}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-semibold tracking-tight text-[#efe9de] line-clamp-2">
                          {focusedProduct.name}
                        </h3>
                        <div className="mt-1.5 text-xs font-medium text-[#b0a99d] font-mono tabular-nums">
                          {focusedProduct.meta?.isSoldOut ? (
                            <span className="text-[#b0a99d] font-semibold">
                              Sold out
                            </span>
                          ) : (
                            <span className="text-[#efe9de]">
                              PKR {focusedProduct.price.toLocaleString()}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="w-16 h-16 rounded-lg bg-[#efeee8] border border-[#262421] p-1 flex items-center justify-center shrink-0">
                        <img
                          src={focusedProduct.images[0]?.url || FALLBACK_PRODUCT_IMAGE}
                          alt={focusedProduct.name}
                          className="w-full h-full object-contain"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setModal360Product(focusedProduct);
                          setIs360ModalOpen(true);
                        }}
                        aria-label={`360 view for ${focusedProduct.name}`}
                        className="px-3 py-1.5 rounded-full text-xs font-medium bg-[#262421] text-[#efe9de] hover:bg-[#3a3632] transition-colors border border-[#3a3632] flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCw className="w-3 h-3 text-[#4cc38a]" strokeWidth={1.5} />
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
                        className="px-3 py-1.5 rounded-full text-xs font-medium bg-[#262421] text-[#efe9de] hover:bg-[#3a3632] transition-colors border border-[#3a3632] flex items-center gap-1 cursor-pointer"
                      >
                        <Camera className="w-3 h-3 text-[#b0a99d]" strokeWidth={1.5} />
                        Try
                      </button>
                      <button
                        onClick={() => openProductDetail(focusedProduct)}
                        disabled={focusedProduct.meta?.isSoldOut}
                        className="px-4 py-1.5 rounded-full text-xs font-medium bg-[#fdfcf9] text-[#1a1917] hover:bg-[#efeee8] transition-colors cursor-pointer"
                      >
                        Open
                      </button>
                    </div>
                  </div>
                </aside>
              )}
            </div>
          )}

          {/* VIEW MODE 3: "GRID" MINIMALIST ARCHITECTURAL FASHION GRID */}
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
                      className="group cursor-pointer rounded-lg bg-[#fdfcf9] p-4 border border-[#e4e2da] hover:border-[#1a1917] transition-colors flex flex-col"
                    >
                      <div className="aspect-square relative w-full flex items-center justify-center overflow-hidden mb-3 bg-[#f7f6f2] rounded-md">
                        <img
                          src={prod.images[0]?.url || FALLBACK_PRODUCT_IMAGE}
                          alt={prod.name}
                          className={`absolute w-full h-full object-contain transition-opacity duration-200 ${
                            isHovered && prod.images[1] ? "opacity-0" : "opacity-100"
                          }`}
                        />
                        {prod.images[1] && (
                          <img
                            src={prod.images[1].url}
                            alt={`${prod.name} back`}
                            className={`absolute w-full h-full object-contain transition-opacity duration-200 ${
                              isHovered ? "opacity-100" : "opacity-0"
                            }`}
                          />
                        )}
                      </div>
                      <div className="flex items-start justify-between gap-2 mt-auto">
                        <div>
                          <h4 className="text-xs font-semibold text-[#1a1917] group-hover:underline">
                            {prod.name}
                          </h4>
                          <p className="text-xs text-[#5c5952] font-mono tabular-nums mt-0.5">
                            {prod.meta?.isSoldOut ? "Sold out" : `PKR ${prod.price.toLocaleString()}`}
                          </p>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openProductDetail(prod);
                          }}
                          className="px-3 py-1 rounded-full text-[11px] font-medium bg-[#1a1917] text-[#fdfcf9] hover:bg-[#2c2a27] transition-colors"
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

          {/* VIEW MODE 4: "STORE" EDITORIAL LOOKBOOK SHOWCASE */}
          {activeView === "Store" && (
            <div className="w-full h-full overflow-y-auto pt-24 pb-24 px-8 max-w-6xl mx-auto space-y-14">
              {/* Spotlight Hero Piece */}
              <div className="bg-[#161513] text-[#efe9de] border border-[#262421] rounded-xl p-8 md:p-12 flex flex-col md:flex-row items-center justify-between gap-8 shadow-xl">
                <div className="max-w-md space-y-4">
                  <span className="text-xs font-medium text-[#b0a99d] block">
                    Signature capsule release
                  </span>
                  <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-white leading-tight">
                    {catalogProducts[0]?.name}
                  </h2>
                  <p className="text-sm text-[#b0a99d] leading-relaxed">
                    {catalogProducts[0]?.meta?.fabricDetails[0]}
                  </p>
                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <button
                      onClick={() => openProductDetail(catalogProducts[0])}
                      className="px-5 py-2.5 rounded-full bg-[#fdfcf9] text-[#1a1917] font-medium text-xs hover:bg-[#efeee8] transition-colors"
                    >
                      Explore piece — <span className="font-mono tabular-nums">PKR {catalogProducts[0]?.price.toLocaleString()}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setModal360Product(catalogProducts[0]);
                        setIs360ModalOpen(true);
                      }}
                      className="px-4 py-2.5 rounded-full bg-[#262421] border border-[#3a3632] text-[#efe9de] font-medium text-xs hover:bg-[#3a3632] transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
                      360°
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTryOnProduct(catalogProducts[0]);
                        setIsTryOnOpen(true);
                      }}
                      className="px-4 py-2.5 rounded-full bg-[#262421] border border-[#3a3632] text-[#efe9de] font-medium text-xs hover:bg-[#3a3632] transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5 text-[#b0a99d]" strokeWidth={1.5} />
                      Try on
                    </button>
                  </div>
                </div>
                <div className="w-72 h-72 md:w-80 md:h-80 flex items-center justify-center bg-[#1c1a18] rounded-lg p-4 border border-[#262421]">
                  <img
                    src={catalogProducts[0]?.images[0]?.url}
                    alt={catalogProducts[0]?.name}
                    className="w-full h-full object-contain"
                  />
                </div>
              </div>

              {/* Capsule Collection Carousel Row */}
              <div>
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-semibold tracking-tight text-[#1a1917]">
                    Permanent studio inventory
                  </h3>
                  <span className="text-xs text-[#5c5952] font-medium tabular-nums">
                    {catalogProducts.length} silhouettes
                  </span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
                  {catalogProducts.slice(1, 9).map((item) => (
                    <div
                      key={item.id}
                      onClick={() => openProductDetail(item)}
                      className="cursor-pointer group rounded-lg bg-[#fdfcf9] p-4 border border-[#e4e2da] hover:border-[#1a1917] transition-colors relative"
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
                          className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#1a1917] hover:bg-[#2c2a27] text-[#fdfcf9] flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Camera className="w-3 h-3" strokeWidth={1.5} />
                          Try on
                        </button>
                      </div>
                      <div className="aspect-square w-full flex items-center justify-center mb-3 bg-[#f7f6f2] rounded-md">
                        <img
                          src={item.images[0]?.url}
                          alt={item.name}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <h4 className="text-xs font-semibold text-[#1a1917] line-clamp-1">{item.name}</h4>
                      <p className="text-xs text-[#5c5952] font-mono tabular-nums mt-1">
                        {item.meta?.isSoldOut ? "Sold out" : `PKR ${item.price.toLocaleString()}`}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* PRODUCT DETAIL VIEW (Slide-Over Drawer & Focused View) */}
      {isDetailOpen && selectedProduct && (
        <div className="fixed inset-0 z-50 flex pointer-events-auto bg-[#161513]/20">
          {/* Left Canvas: Visual Showcase */}
          <div
            onClick={closeProductDetail}
            className="flex-1 relative flex flex-col items-center justify-center p-8 cursor-default"
          >
            <div className="relative w-80 h-80 md:w-96 md:h-96 flex items-center justify-center">
              <img
                src={
                  selectedProduct.images[detailImageIndex]?.url ||
                  selectedProduct.images[0]?.url ||
                  FALLBACK_PRODUCT_IMAGE
                }
                alt={selectedProduct.name}
                className="w-full h-full object-contain"
              />
            </div>

            {/* Bottom Thumbnail Switcher (Front/Back) */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-2.5 bg-[#fdfcf9] px-3 py-2 rounded-lg border border-[#dcd9cf] shadow-md"
            >
              {selectedProduct.images.slice(0, 2).map((img, idx) => {
                const isActive = detailImageIndex === idx;
                return (
                  <button
                    key={img.id || idx}
                    onClick={() => setDetailImageIndex(idx)}
                    className={`w-14 h-14 rounded-md overflow-hidden p-1 bg-[#f7f6f2] transition-colors ${
                      isActive
                        ? "border-2 border-[#1a1917]"
                        : "border border-[#e4e2da] opacity-65 hover:opacity-100"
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
            className="w-[420px] max-w-[92vw] h-full p-6 md:p-8 flex flex-col shadow-2xl overflow-y-auto border-l border-[#262421]"
            style={{
              backgroundColor: "#161513",
              color: "#efe9de",
            }}
          >
            {/* Header & Close Action */}
            <div className="flex items-center justify-between pb-4 border-b border-[#262421]">
              <h2 className="text-base font-semibold text-[#efe9de] tracking-tight">
                {selectedProduct.name}
              </h2>
              <button
                onClick={closeProductDetail}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#262421] border border-[#3a3632] hover:bg-[#3a3632] transition-colors text-xs font-medium text-[#efe9de]"
              >
                <span>Close</span>
                <X className="w-3.5 h-3.5 text-[#b0a99d]" strokeWidth={1.5} />
              </button>
            </div>

            {/* Price Line */}
            <div className="py-4">
              <span className="text-xl font-semibold text-[#efe9de] font-mono tabular-nums tracking-tight">
                {selectedProduct.meta?.isSoldOut
                  ? "Sold out"
                  : `PKR ${selectedProduct.price.toLocaleString()}`}
              </span>
            </div>

            {/* Description Block */}
            <div className="space-y-3 text-xs leading-relaxed text-[#b0a99d] pb-6 border-b border-[#262421]">
              {selectedProduct.meta?.fabricDetails.map((para, i) => (
                <p key={i}>{para}</p>
              ))}

              <div className="p-3.5 rounded-md bg-[#1c1a18] border border-[#262421] text-[#b0a99d] text-[11px] font-medium leading-relaxed">
                {selectedProduct.meta?.shippingNotice}
              </div>
            </div>

            {/* Variant Selector */}
            <div className="py-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#b0a99d]">
                  {selectedProduct.meta?.sizingTitle || "Sizing"}
                </span>
                <button
                  onClick={() => setIsSizingAccordionOpen(!isSizingAccordionOpen)}
                  className="text-xs text-[#b0a99d] hover:text-[#efe9de] flex items-center gap-1 font-mono"
                >
                  {isSizingAccordionOpen ? "-" : "+"}
                </button>
              </div>

              {isSizingAccordionOpen && (
                <div className="p-3 rounded-md bg-[#1c1a18] border border-[#262421] text-[11px] text-[#b0a99d] space-y-1">
                  <div>True to size relaxed streetwear fit.</div>
                  <div>Model is 6&apos;1&quot; wearing size L for structured drape.</div>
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
                        className={`h-9 rounded-md text-xs font-medium transition-colors ${
                          isSelected
                            ? "bg-[#fdfcf9] text-[#1a1917]"
                            : "bg-[#1c1a18] text-[#efe9de] border border-[#262421] hover:border-[#8e887d]"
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
                      className={`h-9 rounded-md text-xs font-medium transition-colors ${
                        selectedVariantId === sz
                          ? "bg-[#fdfcf9] text-[#1a1917]"
                          : "bg-[#1c1a18] text-[#efe9de] border border-[#262421] hover:border-[#8e887d]"
                      }`}
                    >
                      {sz}
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Call-To-Action */}
            <div className="mt-auto pt-6 space-y-3">
              {addedSuccessMessage && (
                <div className="p-2.5 rounded-md bg-[#1c1a18] border border-[#262421] text-[#efe9de] text-xs font-medium flex items-center justify-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
                  Item added to your cart
                </div>
              )}

              <button
                onClick={handleDrawerAddToCart}
                disabled={selectedProduct.meta?.isSoldOut}
                className={`w-full py-3 rounded-md text-xs font-medium transition-colors ${
                  selectedProduct.meta?.isSoldOut
                    ? "bg-[#262421] text-[#8e887d] cursor-not-allowed"
                    : "bg-[#fdfcf9] text-[#1a1917] hover:bg-[#efeee8] cursor-pointer"
                }`}
              >
                {selectedProduct.meta?.isSoldOut ? "Sold out" : "Add to cart"}
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setModal360Product(selectedProduct);
                    setIs360ModalOpen(true);
                  }}
                  className="w-full py-2.5 rounded-md text-xs font-medium transition-colors border border-[#262421] bg-[#1c1a18] text-[#efe9de] hover:bg-[#262421] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
                  360° studio
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTryOnProduct(selectedProduct);
                    setIsTryOnOpen(true);
                  }}
                  className="w-full py-2.5 rounded-md text-xs font-medium transition-colors border border-[#262421] bg-[#1c1a18] text-[#efe9de] hover:bg-[#262421] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 text-[#b0a99d]" strokeWidth={1.5} />
                  Try on
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ASK CONCIERGE MODAL DIALOG */}
      {isAiModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#161513]/55 flex items-center justify-center p-4">
          <div
            className="w-full max-w-md rounded-lg p-6 shadow-xl relative space-y-4 border border-[#262421]"
            style={{ backgroundColor: "#161513", color: "#efe9de" }}
          >
            <button
              onClick={() => setIsAiModalOpen(false)}
              aria-label="Close modal"
              className="absolute top-4 right-4 text-[#b0a99d] hover:text-[#efe9de]"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-[#262421] flex items-center justify-center">
                <MessageCircle className="w-4 h-4 text-[#efe9de]" strokeWidth={1.5} />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#efe9de]">Shopping concierge</h3>
                <p className="text-[11px] text-[#b0a99d]">
                  Sizing, styling advice, and fabric guidance
                </p>
              </div>
            </div>
            <div className="p-3.5 rounded-md bg-[#1c1a18] border border-[#262421] text-xs text-[#b0a99d] space-y-2">
              <p className="font-medium text-[#efe9de]">Suggested questions:</p>
              <button
                onClick={() => {
                  showFeedback(
                    "Zed Pro garments are true-to-size with a relaxed, boxy streetwear drape. For an oversized fit, select one size up.",
                    "info",
                    "Sizing guidance"
                  );
                }}
                className="w-full text-left p-2 rounded-md bg-[#262421] hover:bg-[#3a3632] text-[#efe9de] text-xs transition-colors"
              >
                &quot;How do hoodies fit compared to standard sizing?&quot;
              </button>
              <button
                onClick={() => {
                  showFeedback(
                    "Crafted from heavyweight 500gsm organic long-staple cotton, compact ring spun for durability.",
                    "info",
                    "500gsm fabric density"
                  );
                }}
                className="w-full text-left p-2 rounded-md bg-[#262421] hover:bg-[#3a3632] text-[#efe9de] text-xs transition-colors"
              >
                &quot;Tell me about the 500gsm fabric density.&quot;
              </button>
            </div>
            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setIsAiModalOpen(false)}
                className="px-4 py-2 rounded-md bg-[#fdfcf9] text-[#1a1917] text-xs font-medium hover:bg-[#efeee8] transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LEGAL & POLICY MODAL (FAQ, Terms, Privacy) */}
      {policyModal && (
        <div className="fixed inset-0 z-50 bg-[#161513]/55 flex items-center justify-center p-4">
          <div
            className="w-full max-w-lg rounded-lg p-6 shadow-xl relative space-y-4 border border-[#262421]"
            style={{ backgroundColor: "#161513", color: "#efe9de" }}
          >
            <button
              onClick={() => setPolicyModal(null)}
              aria-label="Close modal"
              className="absolute top-4 right-4 text-[#b0a99d] hover:text-[#efe9de]"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
            <h3 className="text-base font-semibold text-[#efe9de] tracking-tight">{policyModal}</h3>
            <div className="text-xs text-[#b0a99d] leading-relaxed max-h-72 overflow-y-auto space-y-3 pr-2">
              {policyModal === "FAQ" && (
                <>
                  <p><strong className="text-[#efe9de]">Shipping times:</strong> Due to small-batch production, custom pieces dispatch in 4-7 weeks.</p>
                  <p><strong className="text-[#efe9de]">Returns:</strong> Unworn items with original security tags are eligible for exchange within 14 days of receipt.</p>
                  <p><strong className="text-[#efe9de]">Fabric:</strong> 100% organic long-staple cotton.</p>
                </>
              )}
              {policyModal === "Terms" && (
                <>
                  <p>By placing an order on {brandTitle}, you acknowledge the fulfillment timeline specified on each item.</p>
                  <p>Orders are dispatched directly via registered insured couriers with end-to-end tracking.</p>
                </>
              )}
              {policyModal === "Privacy" && (
                <>
                  <p>We respect customer privacy and do not sell personal customer details.</p>
                  <p>All transactions are secured with encrypted payment providers.</p>
                </>
              )}
            </div>
            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setPolicyModal(null)}
                className="px-4 py-2 rounded-md bg-[#fdfcf9] text-[#1a1917] text-xs font-medium hover:bg-[#efeee8] transition-colors"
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
