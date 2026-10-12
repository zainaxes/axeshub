"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { 
  RotateCw, 
  RotateCcw, 
  Play, 
  Pause, 
  Maximize2, 
  Minimize2, 
  Box, 
  Image as ImageIcon,
  Layers,
  Sparkles,
  Smartphone
} from "lucide-react";

const ModelViewer = "model-viewer" as unknown as React.ElementType;

export interface Product3DViewerProps {
  productName: string;
  images?: { url: string; altText?: string | null }[];
  images360?: string[];
  model3dUrl?: string | null;
  initialMode?: "photos" | "spin360" | "model3d";
  className?: string;
  heightClass?: string;
  showModeTabs?: boolean;
  onAddToCart?: () => void;
}

export function Product3DViewer({
  productName,
  images = [],
  images360 = [],
  model3dUrl = null,
  initialMode,
  className = "",
  heightClass = "aspect-[4/5] min-h-[380px]",
  showModeTabs = true,
}: Product3DViewerProps) {
  // Determine available modes
  const hasModel = Boolean(model3dUrl);
  const hasDedicated360 = images360.length > 0;
  const hasPhotos = images.length > 0;

  // Pick sensible starting mode
  const defaultMode: "photos" | "spin360" | "model3d" = initialMode
    ? initialMode
    : hasModel
    ? "model3d"
    : hasDedicated360
    ? "spin360"
    : "photos";

  const [activeMode, setActiveMode] = useState<"photos" | "spin360" | "model3d">(defaultMode);
  const [photoIndex, setPhotoIndex] = useState(0);

  // ─────────────────────────────────────────────────────────────
  // 360° SPIN TURNTABLE ENGINE (Touch & Mouse Drag + Momentum)
  // ─────────────────────────────────────────────────────────────
  // If dedicated 360 frames exist, use them. Otherwise, cycle through available photos.
  const spinFrames = hasDedicated360
    ? images360
    : images.length > 1
    ? images.map((img) => img.url)
    : images.length === 1
    ? [images[0].url]
    : [];

  const totalFrames = Math.max(1, spinFrames.length);
  const [currentFrame, setCurrentFrame] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isAutoSpinning, setIsAutoSpinning] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [tiltPerspective, setTiltPerspective] = useState({ x: 0, y: 0 });

  const containerRef = useRef<HTMLDivElement>(null);
  const dragStartXRef = useRef<number>(0);
  const dragStartFrameRef = useRef<number>(0);
  const autoSpinTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Single-photo interactive perspective tilt
  const isSinglePhoto = spinFrames.length <= 1;

  // Handle Drag Start
  const handlePointerDown = (clientX: number) => {
    setIsDragging(true);
    setHasInteracted(true);
    dragStartXRef.current = clientX;
    dragStartFrameRef.current = currentFrame;
    if (isAutoSpinning) {
      setIsAutoSpinning(false);
    }
  };

  // Handle Drag Move
  const handlePointerMove = (clientX: number) => {
    if (!isDragging) return;

    if (isSinglePhoto) {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const relX = (clientX - rect.left) / rect.width - 0.5;
      setTiltPerspective((prev) => ({ ...prev, x: relX * 24 }));
      return;
    }

    const deltaX = clientX - dragStartXRef.current;
    // Rotate 1 frame per 12 pixels dragged
    const sensitivity = 12;
    const frameDelta = Math.round(deltaX / sensitivity);
    const newFrame = (((dragStartFrameRef.current - frameDelta) % totalFrames) + totalFrames) % totalFrames;
    setCurrentFrame(newFrame);
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    if (isSinglePhoto) {
      setTiltPerspective({ x: 0, y: 0 });
    }
  };

  // Auto-Spin Playback Loop
  useEffect(() => {
    if (isAutoSpinning && totalFrames > 1 && activeMode === "spin360") {
      autoSpinTimerRef.current = setInterval(() => {
        setCurrentFrame((prev) => (prev + 1) % totalFrames);
      }, 70);
    } else if (autoSpinTimerRef.current) {
      clearInterval(autoSpinTimerRef.current);
    }

    return () => {
      if (autoSpinTimerRef.current) clearInterval(autoSpinTimerRef.current);
    };
  }, [isAutoSpinning, totalFrames, activeMode]);

  // Keyboard navigation for 360 spin
  useEffect(() => {
    if (activeMode !== "spin360") return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        setCurrentFrame((prev) => (prev - 1 + totalFrames) % totalFrames);
        setHasInteracted(true);
      } else if (e.key === "ArrowRight") {
        setCurrentFrame((prev) => (prev + 1) % totalFrames);
        setHasInteracted(true);
      } else if (e.key === " ") {
        e.preventDefault();
        setIsAutoSpinning((prev) => !prev);
        setHasInteracted(true);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeMode, totalFrames]);

  // Degree calculation (0° to 360°)
  const currentAngle = Math.round((currentFrame / totalFrames) * 360);

  // ─────────────────────────────────────────────────────────────
  // 3D MODEL VIEWER SCRIPT LOADER (<model-viewer>)
  // ─────────────────────────────────────────────────────────────
  const [modelViewerLoaded, setModelViewerLoaded] = useState(false);
  useEffect(() => {
    if (activeMode === "model3d" && !modelViewerLoaded) {
      if (typeof window !== "undefined" && customElements.get("model-viewer")) {
        setModelViewerLoaded(true);
        return;
      }

      const script = document.createElement("script");
      script.type = "module";
      script.src = "https://ajax.googleapis.com/ajax/libs/model-viewer/4.0.0/model-viewer.min.js";
      script.onload = () => setModelViewerLoaded(true);
      document.head.appendChild(script);
    }
  }, [activeMode, modelViewerLoaded]);

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  return (
    <div
      ref={containerRef}
      className={`relative flex flex-col bg-white border border-[#e9e9e0] rounded-2xl overflow-hidden select-none group/viewer text-black font-sans ${className}`}
    >
      {/* Top Header Controls / Mode Selector */}
      {showModeTabs && (
        <div className="absolute top-3 inset-x-3 z-30 flex items-center justify-between gap-2 pointer-events-none">
          {/* Mode Switcher Tabs */}
          <div className="flex items-center gap-1 p-1 bg-white/95 backdrop-blur-md rounded-xl border border-black/15 pointer-events-auto shadow-md">
            {hasPhotos && (
              <button
                type="button"
                onClick={() => setActiveMode("photos")}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                  activeMode === "photos"
                    ? "bg-black text-white shadow-xs"
                    : "text-black/70 hover:text-black hover:bg-[#e9e9e0]"
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Photos
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveMode("spin360")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                activeMode === "spin360"
                  ? "bg-black text-white shadow-xs"
                  : "text-black/70 hover:text-black hover:bg-[#e9e9e0]"
              }`}
            >
              <RotateCw className="w-3.5 h-3.5" />
              360° Spin
              {hasDedicated360 && (
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              )}
            </button>

            {hasModel && (
              <button
                type="button"
                onClick={() => setActiveMode("model3d")}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                  activeMode === "model3d"
                    ? "bg-black text-white shadow-xs font-bold"
                    : "text-black/70 hover:text-black hover:bg-[#e9e9e0]"
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                3D Model
              </button>
            )}
          </div>

          {/* Fullscreen & Helper Actions */}
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label="Toggle Fullscreen"
              className="p-2 bg-white/95 hover:bg-[#e9e9e0] text-black rounded-xl border border-black/15 shadow-md transition-transform active:scale-95 cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────── */}
      {/* VIEWPORT STAGE (BRIGHT #e9e9e0 FILL) */}
      {/* ───────────────────────────────────────────────────────── */}
      <div
        className={`relative w-full ${heightClass} flex items-center justify-center overflow-hidden bg-[#e9e9e0]/40`}
        onMouseDown={(e) => handlePointerDown(e.clientX)}
        onMouseMove={(e) => handlePointerMove(e.clientX)}
        onMouseUp={handlePointerUp}
        onMouseLeave={handlePointerUp}
        onTouchStart={(e) => handlePointerDown(e.touches[0].clientX)}
        onTouchMove={(e) => handlePointerMove(e.touches[0].clientX)}
        onTouchEnd={handlePointerUp}
        style={{ cursor: activeMode === "spin360" ? (isDragging ? "grabbing" : "grab") : "default" }}
      >
        {/* 1. STANDARD PHOTOS MODE */}
        {activeMode === "photos" && (
          <div className="w-full h-full flex flex-col items-center justify-center p-4">
            <img
              src={images[photoIndex]?.url || spinFrames[0] || "https://images.unsplash.com/photo-1523381294911-8d3cead13475?q=80&w=800"}
              alt={images[photoIndex]?.altText || productName}
              className="max-h-full max-w-full object-contain drop-shadow-md transition-all duration-300"
              draggable={false}
            />

            {/* Photo Thumbnail Strip */}
            {images.length > 1 && (
              <div className="absolute bottom-4 inset-x-4 flex items-center justify-center gap-2 overflow-x-auto pb-1 z-20 pointer-events-auto">
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPhotoIndex(idx)}
                    className={`w-12 h-12 rounded-lg overflow-hidden border-2 transition-all shrink-0 cursor-pointer ${
                      photoIndex === idx
                        ? "border-black scale-105 shadow-md"
                        : "border-black/20 opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img src={img.url} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 2. INTERACTIVE 360° SPIN TURNTABLE */}
        {activeMode === "spin360" && (
          <div className="w-full h-full flex items-center justify-center relative">
            {spinFrames.length > 0 ? (
              <div
                className="w-full h-full flex items-center justify-center transition-transform duration-75"
                style={{
                  transform: isSinglePhoto
                    ? `perspective(800px) rotateY(${tiltPerspective.x}deg)`
                    : "none",
                }}
              >
                <img
                  src={spinFrames[currentFrame]}
                  alt={`${productName} - 360 view frame ${currentFrame + 1}`}
                  className="max-h-full max-w-full object-contain pointer-events-none drop-shadow-md"
                  draggable={false}
                />
              </div>
            ) : (
              <div className="text-center text-black/60 text-sm font-medium">
                No 360° frames available.
              </div>
            )}

            {/* Drag to Rotate Gesture Hint */}
            {!hasInteracted && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-black/10 backdrop-blur-[1px] transition-opacity duration-500">
                <div className="px-5 py-3 rounded-2xl bg-black text-white flex items-center gap-3 shadow-xl">
                  <RotateCw className="w-5 h-5 text-white" />
                  <span className="text-xs font-bold uppercase tracking-wider">
                    Drag horizontally to rotate 360°
                  </span>
                </div>
              </div>
            )}

            {/* Bottom 360° Controls Bar */}
            <div className="absolute bottom-4 inset-x-4 z-20 flex items-center justify-between gap-3 pointer-events-none">
              {/* Play / Pause Auto-Spin */}
              <button
                type="button"
                onClick={() => {
                  setIsAutoSpinning((prev) => !prev);
                  setHasInteracted(true);
                }}
                className="px-3 py-1.5 bg-black hover:bg-black/85 text-white rounded-xl border border-black flex items-center gap-2 text-xs font-bold uppercase tracking-wider shadow-md pointer-events-auto transition-transform active:scale-95 cursor-pointer"
              >
                {isAutoSpinning ? (
                  <>
                    <Pause className="w-3.5 h-3.5 text-white" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 text-white" />
                    Auto Spin
                  </>
                )}
              </button>

              {/* Rotational Angle Badge */}
              <div className="px-3.5 py-1.5 bg-white/95 text-black rounded-xl border border-black/20 flex items-center gap-2 text-xs font-mono font-bold shadow-md pointer-events-auto">
                <span className="text-[10px] text-black font-bold uppercase tracking-widest">360°</span>
                <span className="text-black/30">|</span>
                <span>{currentAngle}°</span>
                <span className="text-black/60">({currentFrame + 1}/{totalFrames})</span>
              </div>

              {/* Step Forward / Backward Micro-Buttons */}
              <div className="flex items-center gap-1 pointer-events-auto">
                <button
                  type="button"
                  aria-label="Rotate previous frame"
                  onClick={() => {
                    setCurrentFrame((prev) => (prev - 1 + totalFrames) % totalFrames);
                    setHasInteracted(true);
                  }}
                  className="p-2 bg-white/95 hover:bg-[#e9e9e0] text-black rounded-xl border border-black/20 shadow-md cursor-pointer transition-transform active:scale-90"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Rotate next frame"
                  onClick={() => {
                    setCurrentFrame((prev) => (prev + 1) % totalFrames);
                    setHasInteracted(true);
                  }}
                  className="p-2 bg-white/95 hover:bg-[#e9e9e0] text-black rounded-xl border border-black/20 shadow-md cursor-pointer transition-transform active:scale-90"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 3. INTERACTIVE 3D GLB/GLTF MODEL VIEWER */}
        {activeMode === "model3d" && model3dUrl && (
          <div className="w-full h-full relative flex items-center justify-center">
            {modelViewerLoaded ? (
              <ModelViewer
                src={model3dUrl}
                alt={`3D Model for ${productName}`}
                auto-rotate=""
                camera-controls=""
                touch-action="pan-y"
                shadow-intensity="1.2"
                exposure="1.0"
                ar=""
                ar-modes="webxr scene-viewer quick-look"
                ar-scale="auto"
                style={{
                  width: "100%",
                  height: "100%",
                  backgroundColor: "transparent",
                  outline: "none",
                }}
              >
                {/* AR Quick Look Button (Mobile iOS & Android SceneViewer) */}
                <button
                  slot="ar-button"
                  type="button"
                  className="absolute bottom-4 right-4 px-4 py-2 bg-white text-black font-bold text-xs uppercase tracking-wider rounded-xl shadow-2xl flex items-center gap-2 hover:bg-neutral-200 transition-all cursor-pointer pointer-events-auto z-20"
                >
                  <Smartphone className="w-4 h-4" />
                  View in your space (AR)
                </button>
              </ModelViewer>
            ) : (
              <div className="flex flex-col items-center justify-center gap-3 text-neutral-600">
                <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-amber-400 animate-spin" />
                <span className="text-xs uppercase tracking-widest font-semibold text-neutral-700">
                  Loading 3D Engine &amp; Model...
                </span>
              </div>
            )}

            {/* 3D Model Badge Overlay */}
            <div className="absolute bottom-4 left-4 z-20 px-3 py-1.5 bg-black/80 text-amber-400 rounded-xl backdrop-blur-md border border-white/10 flex items-center gap-2 text-xs font-bold tracking-wider uppercase shadow-lg">
              <Box className="w-3.5 h-3.5" />
              Interactive 3D Orbit
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
