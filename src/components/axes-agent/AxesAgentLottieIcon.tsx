"use client";

import React, { useEffect, useRef } from "react";
import lottie, { type AnimationItem } from "lottie-web";

interface AxesAgentLottieIconProps {
  hovered?: boolean;
  running?: boolean;
  size?: number;
}

/**
 * Custom minimal geometric kinetic Lottie animation for Axes Agent.
 * Zero generic sparkles or code bars: counter-rotating orbital prism rings in Sage (#87A987) & Tint (#E1DDE7).
 */
const AXES_KINETIC_LOTTIE = {
  v: "5.7.4",
  fr: 60,
  ip: 0,
  op: 180,
  w: 64,
  h: 64,
  nm: "AxesKineticCore",
  ddd: 0,
  assets: [],
  layers: [
    // Layer 1: Outer Sage orbital arcs rotating clockwise
    {
      ddd: 0,
      ind: 1,
      ty: 4,
      nm: "OuterOrbit",
      sr: 1,
      ks: {
        o: { a: 0, k: 95 },
        r: {
          a: 1,
          k: [
            { t: 0, s: [0], i: { x: [0.4], y: [1] }, o: { x: [0.6], y: [0] } },
            { t: 180, s: [360] },
          ],
        },
        p: { a: 0, k: [32, 32, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: {
          a: 1,
          k: [
            { t: 0, s: [100, 100, 100], i: { x: [0.42, 0.42, 0.42], y: [1, 1, 1] }, o: { x: [0.58, 0.58, 0.58], y: [0, 0, 0] } },
            { t: 90, s: [106, 106, 100], i: { x: [0.42, 0.42, 0.42], y: [1, 1, 1] }, o: { x: [0.58, 0.58, 0.58], y: [0, 0, 0] } },
            { t: 180, s: [100, 100, 100] },
          ],
        },
      },
      shapes: [
        {
          ty: "el",
          p: { a: 0, k: [0, 0] },
          s: { a: 0, k: [42, 42] },
          nm: "OuterRing",
        },
        {
          ty: "st",
          c: { a: 0, k: [0.529, 0.663, 0.529, 1] }, // #87A987 Sage Green
          o: { a: 0, k: 100 },
          w: { a: 0, k: 2.6 },
          lc: 2,
          lj: 2,
          d: [
            { n: "d", nm: "dash", v: { a: 0, k: 22 } },
            { n: "g", nm: "gap", v: { a: 0, k: 11 } },
            { n: "o", nm: "offset", v: { a: 0, k: 0 } },
          ],
          nm: "OuterStroke",
        },
      ],
      ip: 0,
      op: 180,
      st: 0,
    },
    // Layer 2: Inner architectural rounded prism counter-rotating
    {
      ddd: 0,
      ind: 2,
      ty: 4,
      nm: "InnerPrism",
      sr: 1,
      ks: {
        o: { a: 0, k: 100 },
        r: {
          a: 1,
          k: [
            { t: 0, s: [45] },
            { t: 180, s: [-315] },
          ],
        },
        p: { a: 0, k: [32, 32, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: {
          a: 1,
          k: [
            { t: 0, s: [96, 96, 100], i: { x: [0.42, 0.42, 0.42], y: [1, 1, 1] }, o: { x: [0.58, 0.58, 0.58], y: [0, 0, 0] } },
            { t: 90, s: [108, 108, 100], i: { x: [0.42, 0.42, 0.42], y: [1, 1, 1] }, o: { x: [0.58, 0.58, 0.58], y: [0, 0, 0] } },
            { t: 180, s: [96, 96, 100] },
          ],
        },
      },
      shapes: [
        {
          ty: "rc",
          p: { a: 0, k: [0, 0] },
          s: { a: 0, k: [22, 22] },
          r: { a: 0, k: 6 },
          nm: "PrismRect",
        },
        {
          ty: "st",
          c: { a: 0, k: [0.882, 0.867, 0.906, 1] }, // #E1DDE7 Crisp Light Tint
          o: { a: 0, k: 100 },
          w: { a: 0, k: 2.2 },
          lc: 2,
          lj: 2,
          nm: "PrismStroke",
        },
      ],
      ip: 0,
      op: 180,
      st: 0,
    },
    // Layer 3: Precision Core Iris Dot
    {
      ddd: 0,
      ind: 3,
      ty: 4,
      nm: "CoreIris",
      sr: 1,
      ks: {
        o: {
          a: 1,
          k: [
            { t: 0, s: [85] },
            { t: 90, s: [100] },
            { t: 180, s: [85] },
          ],
        },
        r: { a: 0, k: 0 },
        p: { a: 0, k: [32, 32, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: {
          a: 1,
          k: [
            { t: 0, s: [90, 90, 100], i: { x: [0.42, 0.42, 0.42], y: [1, 1, 1] }, o: { x: [0.58, 0.58, 0.58], y: [0, 0, 0] } },
            { t: 90, s: [122, 122, 100], i: { x: [0.42, 0.42, 0.42], y: [1, 1, 1] }, o: { x: [0.58, 0.58, 0.58], y: [0, 0, 0] } },
            { t: 180, s: [90, 90, 100] },
          ],
        },
      },
      shapes: [
        {
          ty: "el",
          p: { a: 0, k: [0, 0] },
          s: { a: 0, k: [8, 8] },
          nm: "CoreCircle",
        },
        {
          ty: "fl",
          c: { a: 0, k: [0.529, 0.663, 0.529, 1] }, // #87A987 Sage Core
          o: { a: 0, k: 100 },
          nm: "CoreFill",
        },
      ],
      ip: 0,
      op: 180,
      st: 0,
    },
  ],
};

export function AxesAgentLottieIcon({
  hovered = false,
  running = false,
  size = 34,
}: AxesAgentLottieIconProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const animRef = useRef<AnimationItem | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const anim = lottie.loadAnimation({
      container: containerRef.current,
      renderer: "svg",
      loop: true,
      autoplay: true,
      animationData: AXES_KINETIC_LOTTIE,
    });
    anim.setSpeed(0.8);
    animRef.current = anim;

    return () => {
      anim.destroy();
      animRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!animRef.current) return;
    if (running) {
      animRef.current.setSpeed(2.4);
    } else if (hovered) {
      animRef.current.setSpeed(1.65);
    } else {
      animRef.current.setSpeed(0.8);
    }
  }, [hovered, running]);

  return (
    <div
      ref={containerRef}
      style={{ width: size, height: size }}
      className="pointer-events-none select-none flex items-center justify-center"
      aria-hidden="true"
    />
  );
}
