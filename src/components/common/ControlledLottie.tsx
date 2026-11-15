"use client";

import React, { useEffect, useRef } from "react";
import type { AnimationItem } from "lottie-web";

interface ControlledLottieProps {
  animationPath: string;
  isPlaying?: boolean;
  loop?: boolean;
  speed?: number;
  className?: string;
  style?: React.CSSProperties;
}

export function ControlledLottie({
  animationPath,
  isPlaying = false,
  loop = true,
  speed = 1,
  className = "",
  style,
}: ControlledLottieProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<AnimationItem | null>(null);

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
          loop,
          autoplay: false,
          path: animationPath,
          rendererSettings: {
            preserveAspectRatio: "xMidYMid meet",
          },
        });

        anim.setSpeed(speed);

        anim.addEventListener("DOMLoaded", () => {
          if (!isMounted) return;
          if (isPlaying) {
            anim.play();
          } else {
            anim.goToAndStop(0, true);
          }
        });

        animRef.current = anim;
      } catch (err) {
        console.error("Error loading ControlledLottie:", err);
      }
    });

    return () => {
      isMounted = false;
      if (animRef.current) {
        animRef.current.destroy();
        animRef.current = null;
      }
    };
  }, [animationPath, loop]);

  useEffect(() => {
    if (!animRef.current) return;
    animRef.current.setSpeed(speed);
    if (isPlaying) {
      animRef.current.play();
    } else {
      animRef.current.pause();
    }
  }, [isPlaying, speed]);

  return (
    <div
      ref={containerRef}
      className={`select-none overflow-hidden ${className}`}
      style={style}
    />
  );
}
