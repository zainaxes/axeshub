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
      className={`relative flex flex-col bg-[#fdfcf9] border border-[#e4e2da] rounded-lg overflow-hidden select-none group/viewer text-[#1a1917] font-sans ${className}`}
    >
      {/* Top Header Controls / Mode Selector */}
      {showModeTabs && (
        <div className="absolute top-3 inset-x-3 z-30 flex items-center justify-between gap-2 pointer-events-none">
          {/* Mode Switcher Tabs */}
          <div className="flex items-center gap-1 p-1 bg-[#fdfcf9] rounded-md border border-[#dcd9cf] pointer-events-auto shadow-sm">
            {hasPhotos && (
              <button
                type="button"
                onClick={() => setActiveMode("photos")}
                className={`px-3 py-1.5 text-xs font-medium rounded flex items-center gap-1.5 transition-colors cursor-pointer ${
                  activeMode === "photos"
                    ? "bg-[#1a1917] text-[#fdfcf9]"
                    : "text-[#5c5952] hover:text-[#1a1917] hover:bg-[#efeee8]"
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" strokeWidth={1.5} />
                Photos
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveMode("spin360")}
              className={`px-3 py-1.5 text-xs font-medium rounded flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeMode === "spin360"
                  ? "bg-[#1a1917] text-[#fdfcf9]"
                  : "text-[#5c5952] hover:text-[#1a1917] hover:bg-[#efeee8]"
              }`}
            >
              <RotateCw className="w-3.5 h-3.5" strokeWidth={1.5} />
              360° spin
              {hasDedicated360 && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#15803d]" />
              )}
            </button>

            {hasModel && (
              <button
                type="button"
                onClick={() => setActiveMode("model3d")}
                className={`px-3 py-1.5 text-xs font-medium rounded flex items-center gap-1.5 transition-colors cursor-pointer ${
                  activeMode === "model3d"
                    ? "bg-[#1a1917] text-[#fdfcf9]"
                    : "text-[#5c5952] hover:text-[#1a1917] hover:bg-[#efeee8]"
                }`}
              >
                <Box className="w-3.5 h-3.5" strokeWidth={1.5} />
                3D model
              </button>
            )}
          </div>

          {/* Fullscreen & Helper Actions */}
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label="Toggle fullscreen"
              className="p-2 bg-[#fdfcf9] hover:bg-[#efeee8] text-[#1a1917] rounded-md border border-[#dcd9cf] shadow-sm transition-colors cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" strokeWidth={1.5} /> : <Maximize2 className="w-4 h-4" strokeWidth={1.5} />}
            </button>
          </div>
        </div>
      )}

      {/* VIEWPORT STAGE */}
      <div
        className={`relative w-full ${heightClass} flex items-center justify-center overflow-hidden bg-[#f7f6f2]`}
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
              className="max-h-full max-w-full object-contain transition-opacity duration-200"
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
                    className={`w-12 h-12 rounded-md overflow-hidden border transition-colors shrink-0 cursor-pointer ${
                      photoIndex === idx
                        ? "border-[#1a1917] ring-1 ring-[#1a1917]"
                        : "border-[#dcd9cf] opacity-75 hover:opacity-100"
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
                className="w-full h-full flex items-center justify-center"
                style={{
                  transform: isSinglePhoto
                    ? `perspective(800px) rotateY(${tiltPerspective.x}deg)`
                    : "none",
                }}
              >
                <img
                  src={spinFrames[currentFrame]}
                  alt={`${productName} - 360 view frame ${currentFrame + 1}`}
                  className="max-h-full max-w-full object-contain pointer-events-none"
                  draggable={false}
                />
              </div>
            ) : (
              <div className="text-center text-[#5c5952] text-sm font-medium">
                No 360° frames available.
              </div>
            )}

            {/* Drag to Rotate Gesture Hint */}
            {!hasInteracted && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-[#161513]/15 transition-opacity duration-300">
                <div className="px-4 py-2.5 rounded-md bg-[#161513] text-[#efe9de] border border-[#262421] flex items-center gap-2.5 shadow-lg">
                  <RotateCw className="w-4 h-4 text-[#efe9de]" strokeWidth={1.5} />
                  <span className="text-xs font-medium">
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
                className="px-3 py-1.5 bg-[#1a1917] hover:bg-[#2c2a27] text-[#fdfcf9] rounded-md border border-[#1a1917] flex items-center gap-1.5 text-xs font-medium pointer-events-auto transition-colors cursor-pointer"
              >
                {isAutoSpinning ? (
                  <>
                    <Pause className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Auto spin
                  </>
                )}
              </button>

              {/* Rotational Angle Badge */}
              <div className="px-3.5 py-1.5 bg-[#fdfcf9] text-[#1a1917] rounded-md border border-[#dcd9cf] flex items-center gap-2 text-xs font-mono font-medium tabular-nums pointer-events-auto">
                <span className="text-[11px] font-semibold">360°</span>
                <span className="text-[#dcd9cf]">|</span>
                <span>{currentAngle}°</span>
                <span className="text-[#68645b]">({currentFrame + 1}/{totalFrames})</span>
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
                  className="p-2 bg-[#fdfcf9] hover:bg-[#efeee8] text-[#1a1917] rounded-md border border-[#dcd9cf] cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  aria-label="Rotate next frame"
                  onClick={() => {
                    setCurrentFrame((prev) => (prev + 1) % totalFrames);
                    setHasInteracted(true);
                  }}
                  className="p-2 bg-[#fdfcf9] hover:bg-[#efeee8] text-[#1a1917] rounded-md border border-[#dcd9cf] cursor-pointer transition-colors"
                >
                  <RotateCw className="w-3.5 h-3.5" strokeWidth={1.5} />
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
                {/* AR Quick Look Button */}
                <button
                  slot="ar-button"
                  type="button"
                  className="absolute bottom-4 right-4 px-4 py-2 bg-[#fdfcf9] text-[#1a1917] font-medium text-xs rounded-md border border-[#dcd9cf] shadow-sm flex items-center gap-2 hover:bg-[#efeee8] transition-colors cursor-pointer pointer-events-auto z-20"
                >
                  <Smartphone className="w-4 h-4 text-[#5c5952]" strokeWidth={1.5} />
                  View in your space (AR)
                </button>
              </ModelViewer>
            ) : (
              <div className="flex flex-col items-center justify-center gap-3 text-[#5c5952]">
                <div className="w-8 h-8 rounded-full border-2 border-[#dcd9cf] border-t-[#1a1917] animate-spin" />
                <span className="text-xs font-medium text-[#5c5952]">
                  Loading 3D model...
                </span>
              </div>
            )}

            {/* 3D Model Badge Overlay */}
            <div className="absolute bottom-4 left-4 z-20 px-3 py-1.5 bg-[#161513] text-[#efe9de] rounded-md border border-[#262421] flex items-center gap-2 text-xs font-medium">
              <Box className="w-3.5 h-3.5 text-[#b0a99d]" strokeWidth={1.5} />
              Interactive 3D orbit
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
