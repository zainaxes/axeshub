"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { PublicProduct } from "@/lib/types";
import { detectProductAnchorCategory, TryOnCategory } from "@/lib/try-on/types";
import { getPoseLandmarker, detectPoseInVideo } from "@/lib/try-on/pose-detector";
import { calculateGarmentPlacement, PlacementSmoother } from "@/lib/try-on/pose-calculator";

interface LiveTryOnModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: PublicProduct;
  selectedVariantId?: string;
  onSelectVariant?: (variantId: string) => void;
  onAddToCart?: (product: PublicProduct, variantId?: string, quantity?: number) => void;
  currency?: string;
}

export function LiveTryOnModal({
  isOpen,
  onClose,
  product,
  selectedVariantId,
  onSelectVariant,
  onAddToCart,
  currency = "PKR",
}: LiveTryOnModalProps) {
  const [hasConsented, setHasConsented] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(false);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [fitScale, setFitScale] = useState<number>(1.0); // 0.9 (Slim), 1.0 (Regular), 1.1 (Relaxed)
  const [addedSuccess, setAddedSuccess] = useState<boolean>(false);
  const [isPoseDetected, setIsPoseDetected] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const garmentImgRef = useRef<HTMLImageElement | null>(null);
  const smootherRef = useRef<PlacementSmoother>(new PlacementSmoother());
  const modalContainerRef = useRef<HTMLDivElement | null>(null);

  // Determine active image and price
  const activeVariant = product.variants?.find((v) => v.id === selectedVariantId) || product.variants?.[0];
  const activeImageUrl = product.images?.[0]?.url || "";
  const activePrice = product.salePrice || product.price;

  // Auto-detect category (tops, bottoms, watches, intimates, dresses, eyewear, etc.)
  const category: TryOnCategory = detectProductAnchorCategory(
    product.name,
    product.category?.name || "",
    []
  );

  // Preload garment image
  useEffect(() => {
    if (!activeImageUrl) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = activeImageUrl;
    img.onload = () => {
      garmentImgRef.current = img;
    };
  }, [activeImageUrl]);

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

  // Handle modal close
  const handleModalClose = useCallback(() => {
    stopCamera();
    onClose();
  }, [stopCamera, onClose]);

  // Keyboard accessibility: Escape to close modal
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
      // 1. Initialize camera stream with adaptive mobile/desktop constraints
      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: facingMode,
          width: { ideal: 1280, min: 640 },
          height: { ideal: 720, min: 480 },
        },
        audio: false,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      // 2. Initialize in-browser MediaPipe pose landmarker
      const landmarker = await getPoseLandmarker();
      setIsInitializing(false);

      // 3. Start render loop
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

            // Run pose detection
            const now = performance.now();
            if (now !== lastTime) {
              lastTime = now;
              const landmarks = detectPoseInVideo(landmarker, video, now);

              if (landmarks && landmarks.length > 0) {
                setIsPoseDetected(true);

                // Invert landmarks horizontally to match mirrored canvas
                const mirroredLandmarks = landmarks.map((pt) => ({
                  ...pt,
                  x: 1 - pt.x,
                }));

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

                  // Render garment
                  ctx.drawImage(
                    garmentImgRef.current,
                    -smoothPlacement.width / 2,
                    -smoothPlacement.height / 2,
                    smoothPlacement.width,
                    smoothPlacement.height
                  );

                  ctx.restore();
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
        setCameraError("Camera permission was denied. Please allow camera access in your browser settings to use virtual try-on.");
      } else {
        setCameraError("Unable to access camera. Please verify device permissions and try again.");
      }
    }
  }, [facingMode, fitScale, category, stopCamera]);

  useEffect(() => {
    if (isOpen && hasConsented) {
      startCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen, hasConsented, startCamera, stopCamera]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="vto-modal-title"
      ref={modalContainerRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-md p-0 sm:p-4 text-white font-sans antialiased touch-manipulation"
    >
      {/* ------------------------------------------------------------- */}
      {/* STATE 1: CONSENT & PERMISSION PROMPT                          */}
      {/* ------------------------------------------------------------- */}
      {!hasConsented ? (
        <div
          className="w-full max-w-md bg-neutral-900 border border-neutral-800 p-6 sm:p-8 space-y-6 rounded-none sm:rounded-2xl shadow-2xl"
          role="document"
        >
          <div className="space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-widest text-neutral-400 block">
              Virtual Fitting
            </span>
            <h2
              id="vto-modal-title"
              className="text-xl sm:text-2xl font-bold tracking-tight text-white uppercase"
            >
              Camera Access Required
            </h2>
          </div>

          <div
            id="vto-modal-desc"
            className="space-y-3 text-xs sm:text-sm leading-relaxed text-neutral-300 border-y border-neutral-800 py-4"
          >
            <p>
              Camera access is used strictly to display{" "}
              <span className="text-white font-semibold">{product.name}</span> in real time on your screen.
            </p>
            <p className="text-neutral-400 text-xs">
              All processing executes privately inside your browser. No video, photos, or biometric data are stored, recorded, or sent to any server.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={handleModalClose}
              className="min-h-[48px] flex-1 py-3 px-4 text-xs font-bold uppercase tracking-wider text-neutral-300 hover:text-white border border-neutral-700 hover:border-neutral-500 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-white"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => setHasConsented(true)}
              className="min-h-[48px] flex-1 py-3 px-4 text-xs font-bold uppercase tracking-wider text-black bg-white hover:bg-neutral-200 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Enable Camera
            </button>
          </div>
        </div>
      ) : (
        /* ------------------------------------------------------------- */
        /* STATE 2: ACTIVE LIVE FITTING VIEW (ADAPTIVE ACROSS DEVICES)  */
        /* ------------------------------------------------------------- */
        <div
          role="document"
          className="relative w-full h-[100dvh] sm:h-[88vh] sm:max-w-4xl bg-black border-0 sm:border sm:border-neutral-800 sm:rounded-2xl overflow-hidden flex flex-col justify-between shadow-2xl"
        >
          {/* Top Bar: Accessible header with 48px touch targets */}
          <header className="absolute top-0 inset-x-0 z-20 flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/90 via-black/50 to-transparent">
            <div>
              <h2
                id="vto-modal-title"
                className="text-xs sm:text-sm font-bold uppercase tracking-wider text-white"
              >
                {product.name}
              </h2>
              <p className="text-[10px] sm:text-xs font-medium tracking-wide text-neutral-400 uppercase">
                {category.replace("_", " ")} • {currency} {activePrice.toLocaleString()}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {/* Flip Camera (Selfie / Rear) with 48px accessible tap target */}
              <button
                type="button"
                onClick={() => setFacingMode((prev) => (prev === "user" ? "environment" : "user"))}
                aria-label="Switch between front and back camera"
                className="min-h-[44px] min-w-[44px] px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider bg-neutral-900/90 hover:bg-neutral-800 border border-neutral-700 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-white flex items-center justify-center"
              >
                Flip View
              </button>

              {/* Close Button with 48px accessible tap target */}
              <button
                type="button"
                onClick={handleModalClose}
                aria-label="Close virtual try-on"
                className="min-h-[44px] min-w-[44px] px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider bg-white text-black hover:bg-neutral-200 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-white flex items-center justify-center"
              >
                Close
              </button>
            </div>
          </header>

          {/* Center Canvas & Hidden Video Feed */}
          <main className="relative flex-1 w-full h-full flex items-center justify-center overflow-hidden bg-black">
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
              <div
                role="status"
                aria-live="polite"
                className="absolute inset-0 flex items-center justify-center bg-black/80 z-10"
              >
                <div className="text-center space-y-3">
                  <div className="w-9 h-9 border-2 border-white border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-xs font-semibold uppercase tracking-widest text-neutral-300">
                    Initializing Camera
                  </p>
                </div>
              </div>
            )}

            {/* Error Message */}
            {cameraError && (
              <div
                role="alert"
                className="absolute inset-0 flex items-center justify-center bg-black/90 p-6 z-10"
              >
                <div className="max-w-sm text-center space-y-4">
                  <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed">{cameraError}</p>
                  <button
                    type="button"
                    onClick={startCamera}
                    className="min-h-[48px] py-2.5 px-6 text-xs font-bold uppercase tracking-wider bg-white text-black hover:bg-neutral-200 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-white"
                  >
                    Retry
                  </button>
                </div>
              </div>
            )}

            {/* Accessible Live Region for frame positioning */}
            <div aria-live="polite" aria-atomic="true" className="sr-only">
              {isPoseDetected
                ? "Body detected. Garment is aligned to your posture."
                : "Looking for body. Please stand clearly in front of the camera."}
            </div>

            {/* Visual Frame Guidance when person is not clearly detected */}
            {!isInitializing && !cameraError && !isPoseDetected && (
              <div
                aria-hidden="true"
                className="absolute bottom-28 inset-x-0 flex justify-center pointer-events-none z-10"
              >
                <span className="py-2 px-4 bg-black/80 border border-neutral-700 text-[11px] uppercase font-bold tracking-widest text-neutral-300 rounded-full shadow-lg">
                  Position yourself in frame
                </span>
              </div>
            )}
          </main>

          {/* Bottom Controls Bar (Adaptive layout for Mobile / Tablet / Desktop) */}
          <footer className="absolute bottom-0 inset-x-0 z-20 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-black/95 via-black/75 to-transparent space-y-3">
            {/* Fit Segmented Switcher & Variants */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
              {/* Fit Scale: Slim, Regular, Relaxed (Radio Group Semantics) */}
              <div
                role="radiogroup"
                aria-label="Garment fit style"
                className="flex items-center justify-between sm:justify-start gap-1 bg-neutral-900/90 border border-neutral-800 p-1 rounded-lg"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 px-2">
                  Fit:
                </span>
                <button
                  type="button"
                  role="radio"
                  aria-checked={fitScale === 0.9}
                  onClick={() => setFitScale(0.9)}
                  className={`min-h-[40px] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                    fitScale === 0.9 ? "bg-white text-black" : "text-neutral-400 hover:text-white"
                  }`}
                >
                  Slim
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={fitScale === 1.0}
                  onClick={() => setFitScale(1.0)}
                  className={`min-h-[40px] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                    fitScale === 1.0 ? "bg-white text-black" : "text-neutral-400 hover:text-white"
                  }`}
                >
                  Standard
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={fitScale === 1.1}
                  onClick={() => setFitScale(1.1)}
                  className={`min-h-[40px] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                    fitScale === 1.1 ? "bg-white text-black" : "text-neutral-400 hover:text-white"
                  }`}
                >
                  Relaxed
                </button>
              </div>

              {/* Variant Selector (if variants exist) */}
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
                        className={`min-h-[40px] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider border rounded-lg whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                          isSelected
                            ? "bg-white text-black border-white"
                            : "bg-neutral-900/80 text-neutral-400 border-neutral-700 hover:text-white"
                        }`}
                      >
                        {v.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Direct Add to Bag Button with 48px tap target & assertive live feedback */}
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
                className="w-full min-h-[48px] py-3.5 px-6 text-xs sm:text-sm font-bold uppercase tracking-widest text-black bg-white hover:bg-neutral-200 transition-colors flex items-center justify-center gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-[0.99]"
              >
                {addedSuccess ? "Added To Bag" : `Add To Bag • ${currency} ${activePrice.toLocaleString()}`}
              </button>
            </div>
          </footer>
        </div>
      )}
    </div>
  );
}
