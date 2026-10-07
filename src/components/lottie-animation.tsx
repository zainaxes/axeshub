"use client";

import React, { useEffect, useRef } from "react";

interface LottieAnimationProps {
  animationPath: string;
  loop?: boolean;
  autoplay?: boolean;
  className?: string;
}

export function LottieAnimation({
  animationPath,
  loop = true,
  autoplay = true,
  className = "w-full h-full",
}: LottieAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let animInstance: any = null;

    if (typeof window !== "undefined" && containerRef.current) {
      import("lottie-web").then((lottie) => {
        if (!containerRef.current) return;
        containerRef.current.innerHTML = "";
        animInstance = lottie.default.loadAnimation({
          container: containerRef.current,
          renderer: "svg",
          loop,
          autoplay,
          path: animationPath,
        });
      });
    }

    return () => {
      if (animInstance) {
        animInstance.destroy();
      }
    };
  }, [animationPath, loop, autoplay]);

  return <div ref={containerRef} className={className} />;
}
