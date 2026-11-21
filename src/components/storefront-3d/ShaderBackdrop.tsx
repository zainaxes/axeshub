"use client";

import React, { useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { ShaderBackdropProps } from "./registry";

function ParticleWave({
  particleCount,
  primaryColor,
  secondaryColor,
  speed,
}: {
  particleCount: number;
  primaryColor: string;
  secondaryColor: string;
  speed: number;
}) {
  const pointsRef = useRef<THREE.Points>(null);

  const [positions, colors] = useMemo(() => {
    const pos = new Float32Array(particleCount * 3);
    const col = new Float32Array(particleCount * 3);
    const c1 = new THREE.Color(primaryColor);
    const c2 = new THREE.Color(secondaryColor);

    for (let i = 0; i < particleCount; i++) {
      // Spread across plane
      const x = (Math.random() - 0.5) * 12;
      const z = (Math.random() - 0.5) * 8;
      const y = (Math.random() - 0.5) * 2;

      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;

      // Interpolate colors
      const alpha = Math.random();
      const mixed = c1.clone().lerp(c2, alpha);
      col[i * 3] = mixed.r;
      col[i * 3 + 1] = mixed.g;
      col[i * 3 + 2] = mixed.b;
    }

    return [pos, col];
  }, [particleCount, primaryColor, secondaryColor]);

  useFrame(({ clock }) => {
    if (!pointsRef.current) return;
    const t = clock.getElapsedTime() * speed;
    const pos = pointsRef.current.geometry.attributes.position;

    for (let i = 0; i < particleCount; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = Math.sin(x * 0.8 + t) * 0.4 + Math.cos(z * 0.6 + t * 0.7) * 0.3;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
        />
        <bufferAttribute
          attach="attributes-color"
          args={[colors, 3]}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.06}
        vertexColors
        transparent
        opacity={0.8}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  );
}

export function ShaderBackdrop({
  variant = "aurora-flow",
  primaryColor = "#10b981",
  secondaryColor = "#064e3b",
  particleDensity = 350,
  animationSpeed = 1.0,
}: ShaderBackdropProps) {
  return (
    <div className="relative w-full h-[320px] sm:h-[420px] rounded-3xl overflow-hidden bg-neutral-950 border border-neutral-800 my-6 shadow-2xl">
      <Canvas
        camera={{ position: [0, 2.5, 4.5], fov: 50 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <ambientLight intensity={0.5} />
        <ParticleWave
          particleCount={Math.min(particleDensity, 1000)}
          primaryColor={primaryColor}
          secondaryColor={secondaryColor}
          speed={animationSpeed}
        />
      </Canvas>

      <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-transparent to-transparent pointer-events-none" />

      <div className="absolute top-4 left-6 flex items-center gap-2 pointer-events-none">
        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
        <span className="text-xs font-mono uppercase tracking-widest text-emerald-400/90">
          GPU Shader ({variant})
        </span>
      </div>
    </div>
  );
}
