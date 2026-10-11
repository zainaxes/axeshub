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

  // Start camera stream once consented
  const startCamera = useCallback(async () => {
    stopCamera();
    setCameraError(null);
    setIsInitializing(true);

    try {
      // 1. Initialize camera stream
      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: facingMode,
          width: { ideal: 1280 },
          height: { ideal: 720 },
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-md p-0 sm:p-4 text-white font-sans antialiased">
      {/* ------------------------------------------------------------- */}
      {/* STATE 1: CONSENT & PERMISSION PROMPT                          */}
      {/* ------------------------------------------------------------- */}
      {!hasConsented ? (
        <div className="w-full max-w-md bg-neutral-900 border border-neutral-800 p-6 sm:p-8 space-y-6 rounded-none sm:rounded-xl shadow-2xl">
          <div className="space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-400 block">
              Virtual Fitting
            </span>
            <h2 className="text-xl font-bold tracking-tight text-white uppercase">
              Camera Access Required
            </h2>
          </div>

          <div className="space-y-3 text-xs leading-relaxed text-neutral-300 border-y border-neutral-800 py-4">
            <p>
              Camera access is used strictly to display <span className="text-white font-semibold">{product.name}</span> in real time on your screen.
            </p>
            <p className="text-neutral-400">
              All processing executes privately inside your browser. No video, photos, or biometric data are stored, recorded, or sent to any server.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              onClick={handleModalClose}
              className="flex-1 py-3 px-4 text-xs font-bold uppercase tracking-wider text-neutral-400 hover:text-white border border-neutral-700 hover:border-neutral-500 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => setHasConsented(true)}
              className="flex-1 py-3 px-4 text-xs font-bold uppercase tracking-wider text-black bg-white hover:bg-neutral-200 transition-colors"
            >
              Enable Camera
            </button>
          </div>
        </div>
      ) : (
        /* ------------------------------------------------------------- */
        /* STATE 2: ACTIVE LIVE FITTING VIEW                             */
        /* ------------------------------------------------------------- */
        <div className="relative w-full h-full sm:h-[92vh] sm:max-w-4xl bg-black border border-neutral-800 sm:rounded-xl overflow-hidden flex flex-col justify-between">
          {/* Top Bar: Minimalist product details & Close */}
          <div className="absolute top-0 inset-x-0 z-20 flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/80 via-black/40 to-transparent">
            <div>
              <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-white">
                {product.name}
              </h3>
              <p className="text-[10px] font-medium tracking-wide text-neutral-400 uppercase">
                {category.replace("_", " ")} • {currency} {activePrice.toLocaleString()}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {/* Flip Camera (Selfie / Rear) */}
              <button
                onClick={() => setFacingMode((prev) => (prev === "user" ? "environment" : "user"))}
                className="py-1.5 px-3 text-[10px] font-bold uppercase tracking-wider bg-neutral-900/80 hover:bg-neutral-800 border border-neutral-700 rounded transition-colors"
              >
                Flip View
              </button>
              {/* Close Button */}
              <button
                onClick={handleModalClose}
                className="py-1.5 px-3 text-[10px] font-bold uppercase tracking-wider bg-white text-black hover:bg-neutral-200 rounded transition-colors"
              >
                Close
              </button>
            </div>
          </div>

          {/* Center Canvas & Hidden Video Feed */}
          <div className="relative flex-1 w-full h-full flex items-center justify-center overflow-hidden bg-black">
            <video
              ref={videoRef}
              playsInline
              muted
              className="hidden"
            />
            <canvas
              ref={canvasRef}
              className="w-full h-full object-contain"
            />

            {/* Initializing / Loading Indicator */}
            {isInitializing && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-10">
                <div className="text-center space-y-2">
                  <div className="w-8 h-8 border-2 border-white border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-xs font-semibold uppercase tracking-widest text-neutral-300">
                    Initializing Camera
                  </p>
                </div>
              </div>
            )}

            {/* Error Message */}
            {cameraError && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/90 p-6 z-10">
                <div className="max-w-sm text-center space-y-4">
                  <p className="text-xs text-neutral-300 leading-relaxed">{cameraError}</p>
                  <button
                    onClick={startCamera}
                    className="py-2.5 px-5 text-xs font-bold uppercase tracking-wider bg-white text-black hover:bg-neutral-200 transition-colors"
                  >
                    Retry
                  </button>
                </div>
              </div>
            )}

            {/* Frame Guidance when person is not clearly detected */}
            {!isInitializing && !cameraError && !isPoseDetected && (
              <div className="absolute bottom-28 inset-x-0 flex justify-center pointer-events-none z-10">
                <span className="py-1.5 px-4 bg-black/70 border border-neutral-700 text-[10px] uppercase font-bold tracking-widest text-neutral-300 rounded-full">
                  Position yourself in frame
                </span>
              </div>
            )}
          </div>

          {/* Bottom Controls Bar */}
          <div className="absolute bottom-0 inset-x-0 z-20 p-4 bg-gradient-to-t from-black/90 via-black/60 to-transparent space-y-3">
            {/* Fit Segmented Switcher & Variants */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              {/* Fit Scale: Slim, Regular, Relaxed */}
              <div className="flex items-center gap-1 bg-neutral-900/90 border border-neutral-800 p-1 rounded-md">
                <span className="text-[9px] font-bold uppercase tracking-wider text-neutral-400 px-2">
                  Fit:
                </span>
                <button
                  onClick={() => setFitScale(0.9)}
                  className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded transition-colors ${
                    fitScale === 0.9 ? "bg-white text-black" : "text-neutral-400 hover:text-white"
                  }`}
                >
                  Slim
                </button>
                <button
                  onClick={() => setFitScale(1.0)}
                  className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded transition-colors ${
                    fitScale === 1.0 ? "bg-white text-black" : "text-neutral-400 hover:text-white"
                  }`}
                >
                  Standard
                </button>
                <button
                  onClick={() => setFitScale(1.1)}
                  className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded transition-colors ${
                    fitScale === 1.1 ? "bg-white text-black" : "text-neutral-400 hover:text-white"
                  }`}
                >
                  Relaxed
                </button>
              </div>

              {/* Variant Selector (if variants exist) */}
              {product.variants && product.variants.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto max-w-xs">
                  {product.variants.map((v) => {
                    const isSelected = (selectedVariantId || product.variants[0].id) === v.id;
                    return (
                      <button
                        key={v.id}
                        onClick={() => onSelectVariant?.(v.id)}
                        className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider border rounded transition-colors ${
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

            {/* Direct Add to Bag Button */}
            <div className="pt-1">
              <button
                onClick={() => {
                  if (onAddToCart) {
                    onAddToCart(product, activeVariant?.id, 1);
                    setAddedSuccess(true);
                    setTimeout(() => setAddedSuccess(false), 2000);
                  }
                }}
                className="w-full py-3.5 px-6 text-xs font-bold uppercase tracking-widest text-black bg-white hover:bg-neutral-200 transition-colors flex items-center justify-center gap-2 rounded"
              >
                {addedSuccess ? "Added To Bag" : `Add To Bag • ${currency} ${activePrice.toLocaleString()}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
