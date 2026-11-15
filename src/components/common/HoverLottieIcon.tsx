"use client";

import React, { useEffect, useRef } from "react";
import type { AnimationItem } from "lottie-web";

interface HoverLottieIconProps {
  animationPath: string;
  size?: number | string;
  className?: string;
  title?: string;
  loopOnHover?: boolean;
  active?: boolean;
}

export function HoverLottieIcon({
  animationPath,
  size = 18,
  className = "",
  title,
  loopOnHover = true,
  active = false,
}: HoverLottieIconProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<AnimationItem | null>(null);
  const isHoveredRef = useRef(false);

  useEffect(() => {
    let isMounted = true;

    import("lottie-web").then((lottieModule) => {
      if (!isMounted || !containerRef.current) return;
      const lottie = lottieModule.default || lottieModule;

      try {
        containerRef.current.innerHTML = "";
        const anim = lottie.loadAnimation({
          container: containerRef.current,
          renderer: "svg",
          loop: loopOnHover,
          autoplay: false,
          path: animationPath,
          rendererSettings: {
            preserveAspectRatio: "xMidYMid meet",
          },
        });

        anim.addEventListener("DOMLoaded", () => {
          if (!isMounted) return;
          // Park at frame 0 initially
          anim.goToAndStop(0, true);
          if (isHoveredRef.current || active) {
            anim.play();
          }
        });

        animRef.current = anim;
      } catch (err) {
        console.error("Error loading HoverLottieIcon:", err);
      }
    });

    return () => {
      isMounted = false;
      if (animRef.current) {
        animRef.current.destroy();
        animRef.current = null;
      }
    };
  }, [animationPath, loopOnHover]);

  useEffect(() => {
    if (!animRef.current) return;
    if (active) {
      animRef.current.play();
    } else if (!isHoveredRef.current) {
      animRef.current.goToAndStop(0, true);
    }
  }, [active]);

  const handleMouseEnter = () => {
    isHoveredRef.current = true;
    if (animRef.current) {
      animRef.current.play();
    }
  };

  const handleMouseLeave = () => {
    isHoveredRef.current = false;
    if (animRef.current && !active) {
      animRef.current.goToAndStop(0, true);
    }
  };

  const dimension = typeof size === "number" ? `${size}px` : size;

  return (
    <div
      ref={containerRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      title={title}
      className={`inline-flex items-center justify-center shrink-0 overflow-hidden select-none pointer-events-auto ${className}`}
      style={{
        width: dimension,
        height: dimension,
      }}
    />
  );
}
