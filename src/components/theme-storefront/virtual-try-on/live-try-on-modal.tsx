"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { PublicProduct } from "@/lib/types";
import { detectProductAnchorCategory, TryOnCategory } from "@/lib/try-on/types";
import { getPoseLandmarker, detectPoseInVideo } from "@/lib/try-on/pose-detector";
import { calculateGarmentPlacement, PlacementSmoother } from "@/lib/try-on/pose-calculator";
import {
  extractGarmentSilhouette,
  renderRealisticGarmentFit,
  ProcessedGarment,
} from "@/lib/try-on/garment-warper";

interface LiveTryOnModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: PublicProduct;
  selectedVariantId?: string;
  storeSlug?: string;
  onSelectVariant?: (variantId: string) => void;
  onAddToCart?: (product: PublicProduct, variantId?: string, quantity?: number) => void;
  currency?: string;
}

/**
 * Editorial High-Contrast Virtual Fitting Room
 * Strict 3-color bright design palette:
 * - White (#ffffff): Primary clean surface & background
 * - Warm Light Stone (#e9e9e0): Secondary surface, structural borders, card fills
 * - Black (#000000): High-contrast accent color for actions, active badges, and typography
 */
export function LiveTryOnModal({
  isOpen,
  onClose,
  product,
  selectedVariantId,
  storeSlug,
  onSelectVariant,
  onAddToCart,
  currency = "PKR",
}: LiveTryOnModalProps) {
  const [mounted, setMounted] = useState<boolean>(false);
  const [hasConsented, setHasConsented] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<"mirror" | "ai">("mirror");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(false);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [fitScale, setFitScale] = useState<number>(1.0); // 0.9 (Slim), 1.0 (Regular), 1.1 (Relaxed)
  const [addedSuccess, setAddedSuccess] = useState<boolean>(false);
  const [isPoseDetected, setIsPoseDetected] = useState<boolean>(false);

  // Category state with auto-detection fallback and manual override
  const initialCategory = detectProductAnchorCategory(
    product.name,
    product.category?.name || "",
    []
  );
  const [category, setCategory] = useState<TryOnCategory>(initialCategory);

  // AI Photorealistic Fitting state
  const [aiUserImage, setAiUserImage] = useState<string | null>(null);
  const [aiResultImage, setAiResultImage] = useState<string | null>(null);
  const [isGeneratingAi, setIsGeneratingAi] = useState<boolean>(false);
  const [aiProvider, setAiProvider] = useState<"gemini" | "openai" | "huggingface">("gemini");
  const [customApiKey, setCustomApiKey] = useState<string>("");
  const [showKeyDialog, setShowKeyDialog] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [keySavedToast, setKeySavedToast] = useState<boolean>(false);

  useEffect(() => {
    setMounted(true);
    try {
      const savedKey = localStorage.getItem("zedot_tryon_ai_key");
      if (savedKey) setCustomApiKey(savedKey);
      const savedProvider = localStorage.getItem("zedot_tryon_provider");
      if (savedProvider && ["gemini", "openai", "huggingface"].includes(savedProvider)) {
        setAiProvider(savedProvider as any);
      }
    } catch (_) {}
  }, []);

  // Update category when product changes
  useEffect(() => {
    setCategory(detectProductAnchorCategory(product.name, product.category?.name || "", []));
  }, [product.name, product.category?.name]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const garmentImgRef = useRef<HTMLImageElement | null>(null);
  const smootherRef = useRef<PlacementSmoother>(new PlacementSmoother());
  const modalContainerRef = useRef<HTMLDivElement | null>(null);
  const processedGarmentRef = useRef<ProcessedGarment | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Active variant, image, and price
  const activeVariant = product.variants?.find((v) => v.id === selectedVariantId) || product.variants?.[0];
  const activeImageUrl = product.images?.[0]?.url || "";
  const activePrice = product.salePrice || product.price;

  // Safe CORS-proxied URL to prevent canvas security tainting
  const safeImageUrl = activeImageUrl
    ? activeImageUrl.startsWith("data:")
      ? activeImageUrl
      : `/api/try-on/proxy-image?url=${encodeURIComponent(activeImageUrl)}`
    : "";

  // Preload garment image and dynamically isolate pure fabric silhouette
  useEffect(() => {
    if (!safeImageUrl) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = safeImageUrl;
    img.onload = () => {
      garmentImgRef.current = img;
      try {
        const processed = extractGarmentSilhouette(img);
        processedGarmentRef.current = processed;
      } catch (err) {
        console.warn("Garment background extraction fallback:", err);
      }
    };
    img.onerror = () => {
      const fallbackImg = new Image();
      fallbackImg.src = activeImageUrl;
      fallbackImg.onload = () => {
        garmentImgRef.current = fallbackImg;
      };
    };
  }, [safeImageUrl, activeImageUrl]);

  // Clean stop camera stream
  const stopCamera = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    smootherRef.current.reset();
    setIsPoseDetected(false);
  }, []);

  const handleModalClose = useCallback(() => {
    stopCamera();
    onClose();
  }, [stopCamera, onClose]);

  // Escape to close
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleModalClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, handleModalClose]);

  // Start camera stream once consented
  const startCamera = useCallback(async () => {
    stopCamera();
    setCameraError(null);
    setIsInitializing(true);

    try {
      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: facingMode,
          width: { ideal: 1280, min: 640 },
          height: { ideal: 720, min: 480 },
        },
        audio: false,
      };

      if (typeof navigator === "undefined" || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setIsInitializing(false);
        setCameraError(
          "Camera access is not supported in this browser or requires a secure HTTPS/localhost environment."
        );
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const landmarker = await getPoseLandmarker();
      setIsInitializing(false);

      let lastTime = -1;
      const render = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;

        if (video && canvas && video.readyState >= 2) {
          const videoWidth = video.videoWidth;
          const videoHeight = video.videoHeight;

          if (canvas.width !== videoWidth || canvas.height !== videoHeight) {
            canvas.width = videoWidth;
            canvas.height = videoHeight;
          }

          const ctx = canvas.getContext("2d", { alpha: false });
          if (ctx) {
            // Mirror camera feed for natural reflection
            ctx.save();
            ctx.translate(canvas.width, 0);
            ctx.scale(-1, 1);
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            ctx.restore();

            const now = performance.now();
            if (now !== lastTime) {
              lastTime = now;
              const landmarks = detectPoseInVideo(landmarker, video, now);

              if (landmarks && landmarks.length > 0) {
                setIsPoseDetected(true);

                const mirroredLandmarks = landmarks.map((pt) => ({
                  ...pt,
                  x: 1 - pt.x,
                }));

                let fitted = false;
                if (processedGarmentRef.current) {
                  fitted = renderRealisticGarmentFit(
                    ctx,
                    processedGarmentRef.current,
                    mirroredLandmarks,
                    category,
                    canvas.width,
                    canvas.height,
                    fitScale
                  );
                }

                if (!fitted) {
                  const placement = calculateGarmentPlacement(
                    mirroredLandmarks,
                    category,
                    canvas.width,
                    canvas.height,
                    fitScale
                  );

                  const smoothPlacement = smootherRef.current.smooth(placement);

                  if (smoothPlacement && garmentImgRef.current && garmentImgRef.current.complete) {
                    ctx.save();
                    ctx.globalAlpha = smoothPlacement.opacity;
                    ctx.translate(smoothPlacement.x, smoothPlacement.y);
                    ctx.rotate(smoothPlacement.rotation);

                    const drawSource = processedGarmentRef.current?.canvas || garmentImgRef.current;
                    ctx.drawImage(
                      drawSource,
                      -smoothPlacement.width / 2,
                      -smoothPlacement.height / 2,
                      smoothPlacement.width,
                      smoothPlacement.height
                    );

                    ctx.restore();
                  }
                }
              } else {
                setIsPoseDetected(false);
                smootherRef.current.reset();
              }
            }
          }
        }

        animFrameRef.current = requestAnimationFrame(render);
      };

      animFrameRef.current = requestAnimationFrame(render);
    } catch (err: any) {
      setIsInitializing(false);
      console.error("Camera access error:", err);
      if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
        setCameraError("Camera permission was denied. Please allow camera access in browser settings.");
      } else {
        setCameraError("Unable to access camera. Please verify device permissions and try again.");
      }
    }
  }, [facingMode, fitScale, category, stopCamera]);

  useEffect(() => {
    if (isOpen && hasConsented && activeTab === "mirror") {
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen, hasConsented, activeTab, startCamera, stopCamera]);

  // Capture webcam frame for AI Studio
  const handleSnapPhoto = () => {
    if (canvasRef.current) {
      const video = videoRef.current;
      if (video && video.videoWidth > 0) {
        const offCanvas = document.createElement("canvas");
        offCanvas.width = video.videoWidth;
        offCanvas.height = video.videoHeight;
        const offCtx = offCanvas.getContext("2d");
        if (offCtx) {
          offCtx.translate(offCanvas.width, 0);
          offCtx.scale(-1, 1);
          offCtx.drawImage(video, 0, 0, offCanvas.width, offCanvas.height);
          setAiUserImage(offCanvas.toDataURL("image/jpeg", 0.92));
        }
      } else {
        setAiUserImage(canvasRef.current.toDataURL("image/jpeg", 0.92));
      }
      setActiveTab("ai");
    }
  };

  // Upload photo
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      if (evt.target?.result) {
        setAiUserImage(evt.target.result as string);
        setActiveTab("ai");
      }
    };
    reader.readAsDataURL(file);
  };

  // Save API key
  const handleSaveApiKey = (key: string, provider: string) => {
    try {
      localStorage.setItem("zedot_tryon_ai_key", key.trim());
      localStorage.setItem("zedot_tryon_provider", provider);
      setCustomApiKey(key.trim());
      setKeySavedToast(true);
      setTimeout(() => setKeySavedToast(false), 2500);
      setShowKeyDialog(false);
    } catch (_) {}
  };

  // Run AI Generative Try-On
  const handleGenerateAiTryOn = async () => {
    if (!aiUserImage) {
      setAiError("Please take a photo snapshot or upload a photo first.");
      return;
    }
    setIsGeneratingAi(true);
    setAiError(null);

    try {
      const res = await fetch("/api/try-on/ai-generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": customApiKey.trim(),
        },
        body: JSON.stringify({
          userImage: aiUserImage,
          productImageUrl: activeImageUrl,
          productName: product.name,
          category,
          provider: aiProvider,
          customApiKey: customApiKey.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (data.success && data.imageUrl) {
        setAiResultImage(data.imageUrl);
      } else if (data.needsApiKey) {
        setShowKeyDialog(true);
        setAiError(data.message || "Please enter your free Google Gemini API key or OpenAI key.");
      } else {
        setAiError(data.error || "Failed to generate AI fitting. Please check your API key.");
      }
    } catch (err: any) {
      setAiError(err?.message || "Connection error to AI service.");
    } finally {
      setIsGeneratingAi(false);
    }
  };

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="vto-modal-title"
      ref={modalContainerRef}
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4 text-black font-sans antialiased touch-manipulation"
    >
      {/* ------------------------------------------------------------- */}
      {/* STATE 1: CONSENT PROMPT (BRIGHT & CLEAN)                      */}
      {/* ------------------------------------------------------------- */}
      {!hasConsented ? (
        <div
          className="w-full max-w-md bg-white border border-[#e9e9e0] p-6 sm:p-8 space-y-6 rounded-none sm:rounded-2xl shadow-2xl"
          role="document"
        >
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-widest text-black/60 block">
              Virtual Fitting Room
            </span>
            <h2
              id="vto-modal-title"
              className="text-xl sm:text-2xl font-bold tracking-tight text-black uppercase"
            >
              Camera & AI Studio
            </h2>
          </div>

          <div
            id="vto-modal-desc"
            className="space-y-3 text-xs sm:text-sm leading-relaxed text-black/80 border-y border-[#e9e9e0] py-4 bg-[#e9e9e0]/20 -mx-6 px-6"
          >
            <p>
              Experience <span className="text-black font-bold">{product.name}</span> fitted directly onto you using Live AR Tracking or Generative Photorealistic AI (Google Gemini / OpenAI).
            </p>
            <p className="text-black/60 text-xs">
              Live tracking runs privately in your browser. No video is recorded or stored.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={handleModalClose}
              className="min-h-[48px] flex-1 py-3 px-4 text-xs font-bold uppercase tracking-wider text-black bg-[#e9e9e0] hover:bg-[#e9e9e0]/70 border border-black/15 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => setHasConsented(true)}
              className="min-h-[48px] flex-1 py-3 px-4 text-xs font-bold uppercase tracking-wider text-white bg-black hover:bg-black/85 rounded-lg transition-colors cursor-pointer"
            >
              Enter Fitting Room
            </button>
          </div>
        </div>
      ) : (
        /* ------------------------------------------------------------- */
        /* STATE 2: ACTIVE FITTING ROOM (BRIGHT, HIGH CONTRAST)         */
        /* ------------------------------------------------------------- */
        <div
          role="document"
          className="relative w-full h-[100dvh] sm:h-[90vh] sm:max-w-4xl bg-white border-0 sm:border sm:border-[#e9e9e0] sm:rounded-2xl overflow-hidden flex flex-col justify-between shadow-2xl"
        >
          {/* Top Bar: Clean White with #e9e9e0 border and Black accents */}
          <header className="absolute top-0 inset-x-0 z-30 flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-white/95 backdrop-blur-md border-b border-[#e9e9e0]">
            <div className="flex items-center gap-3">
              <div>
                <h2
                  id="vto-modal-title"
                  className="text-xs sm:text-sm font-bold uppercase tracking-wider text-black"
                >
                  {product.name}
                </h2>
                <p className="text-[10px] sm:text-xs font-semibold tracking-wide text-black/60 uppercase">
                  {currency} {activePrice.toLocaleString()}
                </p>
              </div>

              {/* Manual Category Override */}
              <div className="relative">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TryOnCategory)}
                  aria-label="Product Category Alignment"
                  className="bg-[#e9e9e0] border border-black/20 text-black text-[11px] font-bold py-1.5 px-2.5 rounded-lg focus:outline-none focus:border-black cursor-pointer uppercase tracking-wider"
                >
                  <option value="eyewear">👓 Glasses / Eyewear</option>
                  <option value="top">👕 Tops & Jackets</option>
                  <option value="bottom">👖 Pants & Bottoms</option>
                  <option value="dress">👗 Dresses & Suits</option>
                  <option value="watch">⌚ Watches & Wrist</option>
                  <option value="headwear">🧢 Hats & Caps</option>
                  <option value="generic">✨ Torso Fit</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Tab Mode Toggle (Black Accent for Active Tab) */}
              <div className="flex items-center bg-[#e9e9e0] border border-black/15 p-0.5 rounded-lg text-xs">
                <button
                  type="button"
                  onClick={() => setActiveTab("mirror")}
                  className={`px-3 py-1.5 rounded-md font-bold text-[11px] uppercase tracking-wider transition-colors cursor-pointer ${
                    activeTab === "mirror" ? "bg-black text-white" : "text-black hover:text-black/70"
                  }`}
                >
                  Live Mirror
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("ai");
                    handleSnapPhoto();
                  }}
                  className={`px-3 py-1.5 rounded-md font-bold text-[11px] uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 ${
                    activeTab === "ai" ? "bg-black text-white font-extrabold" : "text-black hover:text-black/70"
                  }`}
                >
                  <span>⚡ AI Studio</span>
                </button>
              </div>

              {/* AI Key Settings Button */}
              <button
                type="button"
                onClick={() => setShowKeyDialog(true)}
                title="Configure AI API Key (Gemini Free / OpenAI)"
                className="min-h-[38px] px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider bg-white border border-black/20 text-black hover:border-black rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
              >
                <span>🔑</span>
                <span className="hidden sm:inline">AI Keys</span>
              </button>

              {/* Flip Camera */}
              {activeTab === "mirror" && (
                <button
                  type="button"
                  onClick={() => setFacingMode((prev) => (prev === "user" ? "environment" : "user"))}
                  aria-label="Switch camera"
                  className="min-h-[38px] px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider bg-[#e9e9e0] border border-black/15 text-black hover:border-black rounded-lg transition-colors cursor-pointer"
                >
                  Flip
                </button>
              )}

              {/* Close Button (Black Accent) */}
              <button
                type="button"
                onClick={handleModalClose}
                aria-label="Close virtual try-on"
                className="min-h-[38px] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider bg-black text-white hover:bg-black/80 rounded-lg transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>
          </header>

          {/* Key Saved Toast */}
          {keySavedToast && (
            <div className="absolute top-16 inset-x-0 z-50 flex justify-center pointer-events-none">
              <span className="bg-black text-white font-bold text-xs uppercase tracking-widest py-2 px-5 rounded-full shadow-xl border border-[#e9e9e0]">
                ✓ AI API Key Saved
              </span>
            </div>
          )}

          {/* ───────────────────────────────────────────────────────────── */}
          {/* TAB 1: LIVE AR CAMERA MIRROR (BRIGHT CLEAN WRAPPER)          */}
          {/* ───────────────────────────────────────────────────────────── */}
          {activeTab === "mirror" && (
            <main className="relative flex-1 w-full h-full flex items-center justify-center overflow-hidden bg-[#e9e9e0]/40 pt-14 pb-24">
              <video
                ref={videoRef}
                playsInline
                muted
                aria-hidden="true"
                className="hidden"
              />
              <canvas
                ref={canvasRef}
                aria-label={`Live camera mirror displaying ${product.name} fitted to your body`}
                className="w-full h-full object-contain"
              />

              {/* Initializing Indicator */}
              {isInitializing && (
                <div role="status" className="absolute inset-0 flex items-center justify-center bg-white/90 backdrop-blur-sm z-10">
                  <div className="text-center space-y-3">
                    <div className="w-9 h-9 border-3 border-black border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-xs font-bold uppercase tracking-widest text-black">
                      Initializing Camera...
                    </p>
                  </div>
                </div>
              )}

              {/* Error Message */}
              {cameraError && (
                <div role="alert" className="absolute inset-0 flex items-center justify-center bg-white/95 p-6 z-10">
                  <div className="max-w-sm text-center space-y-4">
                    <p className="text-xs sm:text-sm text-black leading-relaxed font-medium">{cameraError}</p>
                    <button
                      type="button"
                      onClick={startCamera}
                      className="min-h-[48px] py-2.5 px-6 text-xs font-bold uppercase tracking-wider bg-black text-white hover:bg-black/85 rounded-lg transition-colors cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                </div>
              )}

              {/* Frame guidance */}
              {!isInitializing && !cameraError && !isPoseDetected && (
                <div className="absolute bottom-28 inset-x-0 flex justify-center pointer-events-none z-10">
                  <span className="py-2 px-4 bg-white/95 border border-black/20 text-[11px] uppercase font-bold tracking-widest text-black rounded-full shadow-lg">
                    {category === "eyewear" ? "Align your face with camera" : "Position yourself in frame"}
                  </span>
                </div>
              )}

              {/* Snap to AI Studio button (Black Accent) */}
              <div className="absolute bottom-24 right-4 z-20">
                <button
                  type="button"
                  onClick={handleSnapPhoto}
                  className="py-2.5 px-4 bg-black hover:bg-black/85 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-xl flex items-center gap-2 transition-transform active:scale-95 cursor-pointer"
                >
                  <span>📸</span>
                  <span>Snap to AI Studio</span>
                </button>
              </div>
            </main>
          )}

          {/* ───────────────────────────────────────────────────────────── */}
          {/* TAB 2: AI PHOTOREALISTIC STUDIO (BRIGHT THEME)               */}
          {/* ───────────────────────────────────────────────────────────── */}
          {activeTab === "ai" && (
            <main className="relative flex-1 w-full h-full flex flex-col items-center justify-center overflow-y-auto bg-white p-4 pt-16 pb-24 text-center">
              <div className="w-full max-w-2xl mx-auto space-y-4">
                {/* Result or Input Preview */}
                <div className="relative aspect-[3/4] max-h-[50vh] mx-auto bg-[#e9e9e0] border border-black/15 rounded-2xl overflow-hidden flex items-center justify-center shadow-lg">
                  {aiResultImage ? (
                    <img
                      src={aiResultImage}
                      alt={`Photorealistic AI rendering of ${product.name}`}
                      className="w-full h-full object-cover"
                    />
                  ) : aiUserImage ? (
                    <img
                      src={aiUserImage}
                      alt="Your captured photo snapshot"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="p-8 text-black/70 space-y-3">
                      <div className="text-4xl">📸</div>
                      <p className="text-xs uppercase font-bold tracking-widest text-black">
                        No photo loaded yet
                      </p>
                      <p className="text-xs text-black/60">
                        Take a camera snapshot or upload a portrait to generate photorealistic AI fitting.
                      </p>
                    </div>
                  )}

                  {/* Loading Overlay */}
                  {isGeneratingAi && (
                    <div className="absolute inset-0 bg-white/95 backdrop-blur-sm flex flex-col items-center justify-center gap-4 p-6 text-center z-20">
                      <div className="w-12 h-12 border-4 border-black border-t-transparent rounded-full animate-spin" />
                      <div className="space-y-1">
                        <p className="text-sm font-bold uppercase tracking-widest text-black">
                          AI Studio is generating your fit...
                        </p>
                        <p className="text-xs text-black/60 font-medium">
                          Fitting {product.name} via {aiProvider.toUpperCase()}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* AI Error Display */}
                {aiError && (
                  <div className="p-3 bg-[#e9e9e0] border border-black/25 text-black text-xs rounded-xl text-left flex items-start justify-between gap-3">
                    <p className="leading-relaxed font-medium">{aiError}</p>
                    <button
                      type="button"
                      onClick={() => setShowKeyDialog(true)}
                      className="text-black underline font-bold whitespace-nowrap cursor-pointer"
                    >
                      Set API Key
                    </button>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => setActiveTab("mirror")}
                    className="py-2.5 px-4 bg-white hover:bg-[#e9e9e0] border border-black/20 text-black rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    📸 Retake from Camera
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="py-2.5 px-4 bg-white hover:bg-[#e9e9e0] border border-black/20 text-black rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    📁 Upload Photo
                  </button>

                  {/* Provider Pill */}
                  <select
                    value={aiProvider}
                    onChange={(e) => {
                      const p = e.target.value as any;
                      setAiProvider(p);
                      try {
                        localStorage.setItem("zedot_tryon_provider", p);
                      } catch (_) {}
                    }}
                    className="py-2.5 px-3 bg-[#e9e9e0] border border-black/20 text-black text-xs font-bold rounded-xl cursor-pointer uppercase tracking-wider"
                  >
                    <option value="gemini">Google Gemini (Free Tier)</option>
                    <option value="openai">OpenAI (DALL-E 3)</option>
                    <option value="huggingface">Hugging Face (IDM-VTON)</option>
                  </select>

                  {/* Primary Generate Button (Black Accent) */}
                  <button
                    type="button"
                    disabled={isGeneratingAi || !aiUserImage}
                    onClick={handleGenerateAiTryOn}
                    className="py-3 px-6 bg-black hover:bg-black/85 text-white font-bold text-xs uppercase tracking-widest rounded-xl shadow-lg transition-transform active:scale-95 disabled:opacity-50 cursor-pointer flex items-center gap-2"
                  >
                    <span>✨</span>
                    <span>{aiResultImage ? "Regenerate AI Fit" : "Generate Photorealistic Fit"}</span>
                  </button>

                  {/* Download AI Image */}
                  {aiResultImage && (
                    <a
                      href={aiResultImage}
                      download={`zedot-tryon-${product.name.toLowerCase().replace(/\s+/g, "-")}.jpg`}
                      className="py-2.5 px-4 bg-[#e9e9e0] hover:bg-[#e9e9e0]/80 border border-black/20 text-black rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <span>⬇</span>
                      <span>Download</span>
                    </a>
                  )}
                </div>
              </div>
            </main>
          )}

          {/* ───────────────────────────────────────────────────────────── */}
          {/* API KEY SETTINGS MODAL DIALOG (BRIGHT & HIGH CONTRAST)        */}
          {/* ───────────────────────────────────────────────────────────── */}
          {showKeyDialog && (
            <div className="absolute inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="w-full max-w-md bg-white border-2 border-black p-6 rounded-2xl space-y-5 shadow-2xl text-left text-black">
                <div className="flex items-center justify-between border-b border-[#e9e9e0] pb-3">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-black">
                    AI API Key Configuration
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowKeyDialog(false)}
                    className="text-black/60 hover:text-black text-lg cursor-pointer font-bold"
                  >
                    ✕
                  </button>
                </div>

                <div className="space-y-2 text-xs text-black/80 leading-relaxed">
                  <p>
                    Enter your API key to power Photorealistic Virtual Try-On. Keys are securely stored locally in your browser.
                  </p>
                  <div className="p-3 bg-[#e9e9e0] border border-black/15 rounded-lg space-y-1">
                    <p className="font-bold text-black uppercase tracking-wider text-[11px]">
                      Recommended: Google Gemini (Free)
                    </p>
                    <p className="text-[11px] text-black/70">
                      Get a 100% free API key with generous limits from Google AI Studio.
                    </p>
                    <a
                      href="https://aistudio.google.com/app/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-black underline font-bold text-[11px] inline-block mt-1"
                    >
                      Get Free Gemini API Key ↗
                    </a>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-black mb-1">
                      Choose AI Engine
                    </label>
                    <select
                      value={aiProvider}
                      onChange={(e) => setAiProvider(e.target.value as any)}
                      className="w-full bg-[#e9e9e0] border border-black/20 text-black text-xs p-2.5 rounded-lg cursor-pointer font-medium"
                    >
                      <option value="gemini">Google Gemini (Imagen 3 - Free / Ultra Cheap)</option>
                      <option value="openai">OpenAI (DALL-E 3 with OpenAI Key)</option>
                      <option value="huggingface">Hugging Face (Open Source IDM-VTON)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-black mb-1">
                      {aiProvider === "gemini" ? "Google Gemini API Key" : aiProvider === "openai" ? "OpenAI API Key" : "Hugging Face Access Token"}
                    </label>
                    <input
                      type="password"
                      placeholder={aiProvider === "gemini" ? "AIzaSy..." : aiProvider === "openai" ? "sk-..." : "hf_..."}
                      value={customApiKey}
                      onChange={(e) => setCustomApiKey(e.target.value)}
                      className="w-full bg-white border border-black/30 text-black text-xs p-2.5 rounded-lg focus:border-black focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowKeyDialog(false)}
                    className="flex-1 py-2.5 px-4 bg-[#e9e9e0] text-black hover:bg-[#e9e9e0]/80 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer border border-black/15"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveApiKey(customApiKey, aiProvider)}
                    className="flex-1 py-2.5 px-4 bg-black text-white hover:bg-black/85 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer"
                  >
                    Save Key
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ───────────────────────────────────────────────────────────── */}
          {/* BOTTOM CONTROLS BAR (CLEAN WHITE WITH #e9e9e0 AND BLACK ACCENTS) */}
          {/* ───────────────────────────────────────────────────────────── */}
          <footer className="absolute bottom-0 inset-x-0 z-20 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] bg-white/95 backdrop-blur-md border-t border-[#e9e9e0] space-y-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
              {/* Fit Scale: Slim, Standard, Relaxed */}
              <div
                role="radiogroup"
                aria-label="Garment fit style"
                className="flex items-center justify-between sm:justify-start gap-1 bg-[#e9e9e0] border border-black/15 p-1 rounded-lg"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-black/60 px-2">
                  Fit:
                </span>
                <button
                  type="button"
                  role="radio"
                  aria-checked={fitScale === 0.9}
                  onClick={() => setFitScale(0.9)}
                  className={`min-h-[38px] px-3 py-1 text-[11px] font-bold uppercase tracking-wider rounded-md transition-colors cursor-pointer ${
                    fitScale === 0.9 ? "bg-black text-white" : "text-black hover:text-black/70"
                  }`}
                >
                  Slim
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={fitScale === 1.0}
                  onClick={() => setFitScale(1.0)}
                  className={`min-h-[38px] px-3 py-1 text-[11px] font-bold uppercase tracking-wider rounded-md transition-colors cursor-pointer ${
                    fitScale === 1.0 ? "bg-black text-white" : "text-black hover:text-black/70"
                  }`}
                >
                  Standard
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={fitScale === 1.1}
                  onClick={() => setFitScale(1.1)}
                  className={`min-h-[38px] px-3 py-1 text-[11px] font-bold uppercase tracking-wider rounded-md transition-colors cursor-pointer ${
                    fitScale === 1.1 ? "bg-black text-white" : "text-black hover:text-black/70"
                  }`}
                >
                  Relaxed
                </button>
              </div>

              {/* Variant Selector */}
              {product.variants && product.variants.length > 1 && (
                <div
                  role="radiogroup"
                  aria-label="Product option variants"
                  className="flex items-center gap-1.5 overflow-x-auto max-w-full sm:max-w-xs pb-1 sm:pb-0"
                >
                  {product.variants.map((v) => {
                    const isSelected = (selectedVariantId || product.variants[0].id) === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => onSelectVariant?.(v.id)}
                        className={`min-h-[38px] px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider border rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-black text-white border-black"
                            : "bg-white text-black border-black/20 hover:border-black"
                        }`}
                      >
                        {v.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Direct Add to Bag Button (Black Accent) */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  if (onAddToCart) {
                    onAddToCart(product, activeVariant?.id, 1);
                    setAddedSuccess(true);
                    setTimeout(() => setAddedSuccess(false), 2000);
                  }
                }}
                aria-live="assertive"
                className="w-full min-h-[48px] py-3.5 px-6 text-xs sm:text-sm font-bold uppercase tracking-widest text-white bg-black hover:bg-black/85 transition-colors flex items-center justify-center gap-2 rounded-lg cursor-pointer active:scale-[0.99]"
              >
                {addedSuccess ? "✓ Added To Bag" : `Add To Bag • ${currency} ${activePrice.toLocaleString()}`}
              </button>
            </div>
          </footer>
        </div>
      )}
    </div>,
    document.body
  );
}
