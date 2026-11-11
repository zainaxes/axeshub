"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  Camera,
  Check,
  Download,
  KeyRound,
  Layers,
  RefreshCw,
  Upload,
  X,
} from "lucide-react";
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
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-[#161513]/60 p-0 sm:p-4 text-[#1a1917] font-sans antialiased touch-manipulation"
    >
      {/* ------------------------------------------------------------- */}
      {/* STATE 1: CONSENT PROMPT                                       */}
      {/* ------------------------------------------------------------- */}
      {!hasConsented ? (
        <div
          className="w-full max-w-md bg-[#fdfcf9] border border-[#dcd9cf] p-6 sm:p-8 space-y-6 rounded-none sm:rounded-lg shadow-xl"
          role="document"
        >
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[#5c5952] block">
              Virtual fitting room
            </span>
            <h2
              id="vto-modal-title"
              className="text-xl sm:text-2xl font-semibold tracking-tight text-[#1a1917]"
            >
              Camera and AI studio
            </h2>
          </div>

          <div
            id="vto-modal-desc"
            className="space-y-3 text-xs sm:text-sm leading-relaxed text-[#5c5952] border-y border-[#e4e2da] py-4 bg-[#f7f6f2] -mx-6 px-6"
          >
            <p>
              Experience <span className="text-[#1a1917] font-semibold">{product.name}</span> fitted onto you using Live AR tracking or photorealistic AI rendering (Google Gemini / OpenAI).
            </p>
            <p className="text-[#68645b] text-xs">
              Live tracking runs privately in your browser. No video is recorded or stored.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={handleModalClose}
              className="min-h-[44px] flex-1 py-2.5 px-4 text-xs font-medium text-[#1a1917] bg-[#efeee8] hover:bg-[#e8e6de] border border-[#dcd9cf] rounded-md transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => setHasConsented(true)}
              className="min-h-[44px] flex-1 py-2.5 px-4 text-xs font-medium text-[#fdfcf9] bg-[#1a1917] hover:bg-[#2c2a27] rounded-md transition-colors cursor-pointer"
            >
              Enter fitting room
            </button>
          </div>
        </div>
      ) : (
        /* ------------------------------------------------------------- */
        /* STATE 2: ACTIVE FITTING ROOM                                  */
        /* ------------------------------------------------------------- */
        <div
          role="document"
          className="relative w-full h-[100dvh] sm:h-[90vh] sm:max-w-4xl bg-[#fdfcf9] border-0 sm:border sm:border-[#dcd9cf] sm:rounded-lg overflow-hidden flex flex-col justify-between shadow-xl"
        >
          {/* Top Bar */}
          <header className="absolute top-0 inset-x-0 z-30 flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#fdfcf9] border-b border-[#e4e2da]">
            <div className="flex items-center gap-3">
              <div>
                <h2
                  id="vto-modal-title"
                  className="text-xs sm:text-sm font-semibold text-[#1a1917]"
                >
                  {product.name}
                </h2>
                <p className="text-xs font-medium font-mono tabular-nums text-[#5c5952]">
                  {currency} {activePrice.toLocaleString()}
                </p>
              </div>

              {/* Manual Category Override */}
              <div className="relative">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TryOnCategory)}
                  aria-label="Product category alignment"
                  className="bg-[#efeee8] border border-[#dcd9cf] text-[#1a1917] text-xs font-medium py-1.5 px-2.5 rounded-md focus:outline-none focus:border-[#1a1917] cursor-pointer"
                >
                  <option value="eyewear">Glasses / Eyewear</option>
                  <option value="top">Tops &amp; Jackets</option>
                  <option value="bottom">Pants &amp; Bottoms</option>
                  <option value="dress">Dresses &amp; Suits</option>
                  <option value="watch">Watches &amp; Wrist</option>
                  <option value="headwear">Hats &amp; Caps</option>
                  <option value="generic">Torso fit</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Tab Mode Toggle */}
              <div className="flex items-center bg-[#efeee8] border border-[#dcd9cf] p-0.5 rounded-md text-xs">
                <button
                  type="button"
                  onClick={() => setActiveTab("mirror")}
                  className={`px-3 py-1.5 rounded font-medium text-xs transition-colors cursor-pointer ${
                    activeTab === "mirror" ? "bg-[#1a1917] text-[#fdfcf9]" : "text-[#5c5952] hover:text-[#1a1917]"
                  }`}
                >
                  Live mirror
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("ai");
                    handleSnapPhoto();
                  }}
                  className={`px-3 py-1.5 rounded font-medium text-xs transition-colors cursor-pointer flex items-center gap-1.5 ${
                    activeTab === "ai" ? "bg-[#1a1917] text-[#fdfcf9]" : "text-[#5c5952] hover:text-[#1a1917]"
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>AI studio</span>
                </button>
              </div>

              {/* AI Key Settings Button */}
              <button
                type="button"
                onClick={() => setShowKeyDialog(true)}
                title="Configure AI API key"
                className="min-h-[36px] px-2.5 py-1.5 text-xs font-medium bg-[#fdfcf9] border border-[#dcd9cf] text-[#1a1917] hover:bg-[#efeee8] rounded-md transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#5c5952]" strokeWidth={1.5} />
                <span className="hidden sm:inline">API keys</span>
              </button>

              {/* Flip Camera */}
              {activeTab === "mirror" && (
                <button
                  type="button"
                  onClick={() => setFacingMode((prev) => (prev === "user" ? "environment" : "user"))}
                  aria-label="Switch camera"
                  className="min-h-[36px] px-2.5 py-1.5 text-xs font-medium bg-[#efeee8] border border-[#dcd9cf] text-[#1a1917] hover:bg-[#e8e6de] rounded-md transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#5c5952]" strokeWidth={1.5} />
                  <span>Flip</span>
                </button>
              )}

              {/* Close Button */}
              <button
                type="button"
                onClick={handleModalClose}
                aria-label="Close virtual try-on"
                className="min-h-[36px] px-2.5 py-1.5 bg-[#1a1917] text-[#fdfcf9] hover:bg-[#2c2a27] rounded-md transition-colors flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
          </header>

          {/* Key Saved Toast */}
          {keySavedToast && (
            <div className="absolute top-16 inset-x-0 z-50 flex justify-center pointer-events-none">
              <span className="bg-[#161513] text-[#efe9de] font-medium text-xs py-2 px-4 rounded-full shadow-lg border border-[#262421] flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
                AI API key saved
              </span>
            </div>
          )}

          {/* TAB 1: LIVE AR CAMERA MIRROR */}
          {activeTab === "mirror" && (
            <main className="relative flex-1 w-full h-full flex items-center justify-center overflow-hidden bg-[#f7f6f2] pt-14 pb-24">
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
                <div role="status" className="absolute inset-0 flex items-center justify-center bg-[#fdfcf9]/95 z-10">
                  <div className="text-center space-y-3">
                    <div className="w-8 h-8 border-2 border-[#1a1917] border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-xs font-medium text-[#1a1917]">
                      Initializing camera...
                    </p>
                  </div>
                </div>
              )}

              {/* Error Message */}
              {cameraError && (
                <div role="alert" className="absolute inset-0 flex items-center justify-center bg-[#fdfcf9] p-6 z-10">
                  <div className="max-w-sm text-center space-y-4">
                    <p className="text-xs sm:text-sm text-[#1a1917] leading-relaxed font-medium">{cameraError}</p>
                    <button
                      type="button"
                      onClick={startCamera}
                      className="min-h-[44px] py-2.5 px-6 text-xs font-medium bg-[#1a1917] text-[#fdfcf9] hover:bg-[#2c2a27] rounded-md transition-colors cursor-pointer"
                    >
                      Retry camera
                    </button>
                  </div>
                </div>
              )}

              {/* Frame guidance */}
              {!isInitializing && !cameraError && !isPoseDetected && (
                <div className="absolute bottom-28 inset-x-0 flex justify-center pointer-events-none z-10">
                  <span className="py-1.5 px-4 bg-[#fdfcf9] border border-[#dcd9cf] text-xs font-medium text-[#1a1917] rounded-full shadow-sm">
                    {category === "eyewear" ? "Align your face with camera" : "Position yourself in frame"}
                  </span>
                </div>
              )}

              {/* Snap to AI Studio button */}
              <div className="absolute bottom-24 right-4 z-20">
                <button
                  type="button"
                  onClick={handleSnapPhoto}
                  className="py-2.5 px-4 bg-[#1a1917] hover:bg-[#2c2a27] text-[#fdfcf9] font-medium text-xs rounded-md shadow-md flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4" strokeWidth={1.5} />
                  <span>Snap to AI studio</span>
                </button>
              </div>
            </main>
          )}

          {/* TAB 2: AI PHOTOREALISTIC STUDIO */}
          {activeTab === "ai" && (
            <main className="relative flex-1 w-full h-full flex flex-col items-center justify-center overflow-y-auto bg-[#f7f6f2] p-4 pt-16 pb-24 text-center">
              <div className="w-full max-w-2xl mx-auto space-y-4">
                {/* Result or Input Preview */}
                <div className="relative aspect-[3/4] max-h-[50vh] mx-auto bg-[#efeee8] border border-[#dcd9cf] rounded-lg overflow-hidden flex items-center justify-center">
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
                    <div className="p-8 text-[#5c5952] space-y-3 flex flex-col items-center">
                      <Camera className="w-8 h-8 text-[#68645b]" strokeWidth={1.5} />
                      <p className="text-xs font-semibold text-[#1a1917]">
                        No photo loaded yet
                      </p>
                      <p className="text-xs text-[#5c5952] max-w-xs">
                        Take a camera snapshot or upload a portrait to generate a fitting preview.
                      </p>
                    </div>
                  )}

                  {/* Loading Overlay */}
                  {isGeneratingAi && (
                    <div className="absolute inset-0 bg-[#fdfcf9]/95 flex flex-col items-center justify-center gap-4 p-6 text-center z-20">
                      <div className="w-10 h-10 border-2 border-[#1a1917] border-t-transparent rounded-full animate-spin" />
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-[#1a1917]">
                          Generating fitting preview...
                        </p>
                        <p className="text-xs text-[#5c5952] font-medium">
                          Fitting {product.name} via {aiProvider}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* AI Error Display */}
                {aiError && (
                  <div className="p-3 bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-xs rounded-md text-left flex items-start justify-between gap-3">
                    <p className="leading-relaxed font-medium">{aiError}</p>
                    <button
                      type="button"
                      onClick={() => setShowKeyDialog(true)}
                      className="text-[#1a1917] underline font-medium whitespace-nowrap cursor-pointer"
                    >
                      Set API key
                    </button>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center justify-center gap-2.5">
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
                    className="py-2 px-3.5 bg-[#fdfcf9] hover:bg-[#efeee8] border border-[#dcd9cf] text-[#1a1917] rounded-md text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5 text-[#5c5952]" strokeWidth={1.5} />
                    <span>Retake from camera</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="py-2 px-3.5 bg-[#fdfcf9] hover:bg-[#efeee8] border border-[#dcd9cf] text-[#1a1917] rounded-md text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#5c5952]" strokeWidth={1.5} />
                    <span>Upload photo</span>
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
                    className="py-2 px-3 bg-[#efeee8] border border-[#dcd9cf] text-[#1a1917] text-xs font-medium rounded-md cursor-pointer focus:outline-none focus:border-[#1a1917]"
                  >
                    <option value="gemini">Google Gemini</option>
                    <option value="openai">OpenAI (DALL-E 3)</option>
                    <option value="huggingface">Hugging Face (IDM-VTON)</option>
                  </select>

                  {/* Primary Generate Button */}
                  <button
                    type="button"
                    disabled={isGeneratingAi || !aiUserImage}
                    onClick={handleGenerateAiTryOn}
                    className="py-2.5 px-5 bg-[#1a1917] hover:bg-[#2c2a27] text-[#fdfcf9] font-medium text-xs rounded-md transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-2"
                  >
                    <Layers className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>{aiResultImage ? "Regenerate fit" : "Generate fit"}</span>
                  </button>

                  {/* Download AI Image */}
                  {aiResultImage && (
                    <a
                      href={aiResultImage}
                      download={`zedot-tryon-${product.name.toLowerCase().replace(/\s+/g, "-")}.jpg`}
                      className="py-2 px-3.5 bg-[#efeee8] hover:bg-[#e8e6de] border border-[#dcd9cf] text-[#1a1917] rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#5c5952]" strokeWidth={1.5} />
                      <span>Download</span>
                    </a>
                  )}
                </div>
              </div>
            </main>
          )}

          {/* API KEY SETTINGS MODAL DIALOG */}
          {showKeyDialog && (
            <div className="absolute inset-0 z-50 bg-[#161513]/55 flex items-center justify-center p-4">
              <div className="w-full max-w-md bg-[#fdfcf9] border border-[#dcd9cf] p-6 rounded-lg space-y-5 shadow-xl text-left text-[#1a1917]">
                <div className="flex items-center justify-between border-b border-[#e4e2da] pb-3">
                  <h3 className="text-sm font-semibold text-[#1a1917]">
                    AI API key configuration
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowKeyDialog(false)}
                    aria-label="Close modal"
                    className="p-1 rounded-md text-[#68645b] hover:text-[#1a1917] hover:bg-[#efeee8] cursor-pointer"
                  >
                    <X className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                </div>

                <div className="space-y-2 text-xs text-[#5c5952] leading-relaxed">
                  <p>
                    Enter your API key to power AI virtual try-on. Keys are stored locally in your browser.
                  </p>
                  <div className="p-3 bg-[#f7f6f2] border border-[#e4e2da] rounded-md space-y-1">
                    <p className="font-semibold text-[#1a1917] text-xs">
                      Google Gemini API
                    </p>
                    <p className="text-[11px] text-[#5c5952]">
                      Obtain a Gemini API key from Google AI Studio.
                    </p>
                    <a
                      href="https://aistudio.google.com/app/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#1a1917] underline font-medium text-[11px] inline-block mt-1"
                    >
                      Get Gemini API key
                    </a>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-[#1a1917] mb-1">
                      Choose AI engine
                    </label>
                    <select
                      value={aiProvider}
                      onChange={(e) => setAiProvider(e.target.value as any)}
                      className="w-full bg-[#fdfcf9] border border-[#dcd9cf] text-[#1a1917] text-xs p-2 rounded-md cursor-pointer font-medium focus:outline-none focus:border-[#1a1917]"
                    >
                      <option value="gemini">Google Gemini (Imagen 3)</option>
                      <option value="openai">OpenAI (DALL-E 3 with OpenAI key)</option>
                      <option value="huggingface">Hugging Face (IDM-VTON)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#1a1917] mb-1">
                      {aiProvider === "gemini" ? "Google Gemini API key" : aiProvider === "openai" ? "OpenAI API key" : "Hugging Face access token"}
                    </label>
                    <input
                      type="password"
                      placeholder={aiProvider === "gemini" ? "AIzaSy..." : aiProvider === "openai" ? "sk-..." : "hf_..."}
                      value={customApiKey}
                      onChange={(e) => setCustomApiKey(e.target.value)}
                      className="w-full bg-[#fdfcf9] border border-[#dcd9cf] text-[#1a1917] text-xs font-mono p-2 rounded-md focus:border-[#1a1917] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowKeyDialog(false)}
                    className="flex-1 py-2 px-4 bg-[#efeee8] text-[#1a1917] hover:bg-[#e8e6de] rounded-md text-xs font-medium cursor-pointer border border-[#dcd9cf]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveApiKey(customApiKey, aiProvider)}
                    className="flex-1 py-2 px-4 bg-[#1a1917] text-[#fdfcf9] hover:bg-[#2c2a27] rounded-md text-xs font-medium cursor-pointer"
                  >
                    Save key
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* BOTTOM CONTROLS BAR */}
          <footer className="absolute bottom-0 inset-x-0 z-20 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] bg-[#fdfcf9] border-t border-[#e4e2da] space-y-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
              {/* Fit Scale: Slim, Standard, Relaxed */}
              <div
                role="radiogroup"
                aria-label="Garment fit style"
                className="flex items-center justify-between sm:justify-start gap-1 bg-[#efeee8] border border-[#dcd9cf] p-1 rounded-md"
              >
                <span className="text-[11px] font-medium text-[#5c5952] px-2">
                  Fit:
                </span>
                <button
                  type="button"
                  role="radio"
                  aria-checked={fitScale === 0.9}
                  onClick={() => setFitScale(0.9)}
                  className={`min-h-[34px] px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                    fitScale === 0.9 ? "bg-[#1a1917] text-[#fdfcf9]" : "text-[#1a1917] hover:text-[#5c5952]"
                  }`}
                >
                  Slim
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={fitScale === 1.0}
                  onClick={() => setFitScale(1.0)}
                  className={`min-h-[34px] px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                    fitScale === 1.0 ? "bg-[#1a1917] text-[#fdfcf9]" : "text-[#1a1917] hover:text-[#5c5952]"
                  }`}
                >
                  Standard
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={fitScale === 1.1}
                  onClick={() => setFitScale(1.1)}
                  className={`min-h-[34px] px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                    fitScale === 1.1 ? "bg-[#1a1917] text-[#fdfcf9]" : "text-[#1a1917] hover:text-[#5c5952]"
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
                        className={`min-h-[34px] px-3 py-1 text-xs font-medium border rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-[#1a1917] text-[#fdfcf9] border-[#1a1917]"
                            : "bg-[#fdfcf9] text-[#1a1917] border-[#dcd9cf] hover:border-[#1a1917]"
                        }`}
                      >
                        {v.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Direct Add to Bag Button */}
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
                className="w-full min-h-[44px] py-3 px-6 text-xs sm:text-sm font-medium text-[#fdfcf9] bg-[#1a1917] hover:bg-[#2c2a27] transition-colors flex items-center justify-center gap-2 rounded-md cursor-pointer"
              >
                {addedSuccess ? (
                  <>
                    <Check className="w-4 h-4" strokeWidth={1.5} />
                    <span>Added to bag</span>
                  </>
                ) : (
                  <>
                    <span>Add to bag</span>
                    <span>•</span>
                    <span className="font-mono tabular-nums">
                      {currency} {activePrice.toLocaleString()}
                    </span>
                  </>
                )}
              </button>
            </div>
          </footer>
        </div>
      )}
    </div>,
    document.body
  );
}
