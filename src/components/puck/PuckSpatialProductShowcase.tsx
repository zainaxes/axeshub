"use client";

import React, { useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Float, MeshReflectorMaterial, ContactShadows, Environment } from "@react-three/drei";
import * as THREE from "three";

export interface PuckSpatialProductShowcaseProps {
  headline?: string;
  subheadline?: string;
  badge?: string;
  price?: string;
  ctaText?: string;
  ctaLink?: string;
  theme?: "dark" | "luxury_gold" | "cyber_neon" | "minimal_light";
  pedestalType?: "glass" | "matte_carbon" | "brushed_gold" | "obsidian";
  showcaseGeometry?: "watch" | "sneaker" | "crystal" | "cube" | "torus";
  accentColor?: string;
  autoRotateSpeed?: number;
  environmentPreset?: "city" | "studio" | "sunset" | "night";
}

function ProceduralWatchMesh({ accentColor = "#d4af37" }: { accentColor?: string }) {
  const meshRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.y += delta * 0.4;
    }
  });

  return (
    <group ref={meshRef} position={[0, 0.4, 0]}>
      {/* Watch Case */}
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[1.2, 1.2, 0.35, 64]} />
        <meshStandardMaterial
          color="#18181b"
          metalness={0.9}
          roughness={0.2}
          envMapIntensity={1.5}
        />
      </mesh>

      {/* Watch Bezel Accent Ring */}
      <mesh position={[0, 0.18, 0]}>
        <torusGeometry args={[1.22, 0.06, 32, 64]} />
        <meshStandardMaterial
          color={accentColor}
          metalness={0.95}
          roughness={0.15}
        />
      </mesh>

      {/* Watch Face Inner */}
      <mesh position={[0, 0.19, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.1, 64]} />
        <meshStandardMaterial
          color="#09090b"
          metalness={0.8}
          roughness={0.3}
        />
      </mesh>

      {/* Watch Straps */}
      <mesh position={[0, 0, 1.5]} castShadow>
        <boxGeometry args={[0.9, 0.2, 1.8]} />
        <meshStandardMaterial color="#27272a" roughness={0.7} metalness={0.1} />
      </mesh>
      <mesh position={[0, 0, -1.5]} castShadow>
        <boxGeometry args={[0.9, 0.2, 1.8]} />
        <meshStandardMaterial color="#27272a" roughness={0.7} metalness={0.1} />
      </mesh>
    </group>
  );
}

function ProceduralCrystalMesh({ accentColor = "#38bdf8" }: { accentColor?: string }) {
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.y += delta * 0.6;
      meshRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.8) * 0.2;
    }
  });

  return (
    <mesh ref={meshRef} position={[0, 0.6, 0]} castShadow>
      <octahedronGeometry args={[1.3, 0]} />
      <meshPhysicalMaterial
        color={accentColor}
        transmission={0.9}
        opacity={1}
        transparent
        roughness={0.05}
        ior={1.75}
        thickness={1.5}
      />
    </mesh>
  );
}

function ProceduralSneakerAbstract({ accentColor = "#10b981" }: { accentColor?: string }) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.5;
    }
  });

  return (
    <group ref={groupRef} position={[0, 0.5, 0]}>
      {/* Sole */}
      <mesh position={[0, -0.2, 0]} castShadow>
        <boxGeometry args={[1.2, 0.35, 2.6]} />
        <meshStandardMaterial color="#ffffff" roughness={0.4} />
      </mesh>
      {/* Body */}
      <mesh position={[0, 0.25, 0.1]} castShadow>
        <boxGeometry args={[1.1, 0.6, 2.2]} />
        <meshStandardMaterial color="#18181b" roughness={0.3} metalness={0.3} />
      </mesh>
      {/* Accent Wing */}
      <mesh position={[0, 0.35, -0.2]}>
        <boxGeometry args={[1.15, 0.2, 1.2]} />
        <meshStandardMaterial color={accentColor} metalness={0.8} roughness={0.2} />
      </mesh>
    </group>
  );
}

export function PuckSpatialProductShowcase({
  headline = "Next-Generation Spatial Luxury",
  subheadline = "Precision engineered 3D showcase. Rotate, explore, and inspect details in real-time WebGL.",
  badge = "Exclusive Edition",
  price = "$1,450",
  ctaText = "Acquire Now",
  ctaLink = "#buy",
  theme = "dark",
  pedestalType = "glass",
  showcaseGeometry = "watch",
  accentColor = "#10b981",
  autoRotateSpeed = 0.8,
  environmentPreset = "studio",
}: PuckSpatialProductShowcaseProps) {
  const isDark = theme !== "minimal_light";
  const bgClass =
    theme === "luxury_gold"
      ? "bg-gradient-to-b from-[#12100e] via-[#080706] to-[#000000]"
      : theme === "cyber_neon"
      ? "bg-gradient-to-b from-[#090d16] via-[#05070d] to-[#000000]"
      : theme === "minimal_light"
      ? "bg-gradient-to-b from-[#f8fafc] via-[#f1f5f9] to-[#e2e8f0] text-zinc-900"
      : "bg-gradient-to-b from-[#0d0d12] via-[#09090c] to-[#000000]";

  return (
    <section className={`relative w-full py-16 md:py-24 overflow-hidden ${bgClass} transition-colors duration-300`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left Text & Value Proposition */}
          <div className="lg:col-span-5 space-y-6 z-10">
            {badge && (
              <span
                className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold tracking-wider uppercase border"
                style={{
                  color: accentColor,
                  borderColor: `${accentColor}40`,
                  backgroundColor: `${accentColor}15`,
                }}
              >
                {badge}
              </span>
            )}

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-tight">
              {headline}
            </h1>

            <p className="text-zinc-400 text-base sm:text-lg leading-relaxed">
              {subheadline}
            </p>

            <div className="flex items-baseline gap-4 pt-2">
              <span className="text-3xl sm:text-4xl font-mono font-bold text-white">
                {price}
              </span>
              <span className="text-xs text-zinc-500 uppercase tracking-wider">
                VAT & Global Insured Shipping Included
              </span>
            </div>

            <div className="pt-4 flex flex-wrap items-center gap-4">
              <a
                href={ctaLink}
                className="px-8 py-3.5 rounded-xl font-semibold text-sm transition-all transform hover:scale-[1.02] active:scale-[0.98] shadow-lg flex items-center justify-center cursor-pointer text-white"
                style={{
                  backgroundColor: accentColor,
                  boxShadow: `0 10px 25px -5px ${accentColor}40`,
                }}
              >
                {ctaText}
              </a>
              <span className="text-xs text-zinc-500 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                Live 3D WebGL Canvas
              </span>
            </div>
          </div>

          {/* Right Interactive 3D Canvas Viewport */}
          <div className="lg:col-span-7 h-[420px] sm:h-[500px] w-full relative rounded-2xl overflow-hidden border border-white/10 shadow-2xl bg-black/40 backdrop-blur-xs">
            <div className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-md bg-black/60 backdrop-blur-md border border-white/10 text-[11px] font-mono text-zinc-400">
              Interactive 3D Viewport • Drag to Orbit
            </div>

            <Canvas
              shadows
              camera={{ position: [0, 2.5, 4.5], fov: 45 }}
              className="w-full h-full cursor-grab active:cursor-grabbing"
            >
              <ambientLight intensity={0.4} />
              <directionalLight
                position={[5, 8, 5]}
                intensity={1.2}
                castShadow
                shadow-mapSize={1024}
              />
              <pointLight position={[-4, 3, -3]} intensity={0.5} color={accentColor} />

              <Environment preset={environmentPreset as any} />

              <Float speed={autoRotateSpeed} rotationIntensity={0.2} floatIntensity={0.3}>
                {showcaseGeometry === "watch" && (
                  <ProceduralWatchMesh accentColor={accentColor} />
                )}
                {showcaseGeometry === "sneaker" && (
                  <ProceduralSneakerAbstract accentColor={accentColor} />
                )}
                {showcaseGeometry === "crystal" && (
                  <ProceduralCrystalMesh accentColor={accentColor} />
                )}
                {showcaseGeometry === "cube" && (
                  <mesh position={[0, 0.5, 0]} castShadow>
                    <boxGeometry args={[1.5, 1.5, 1.5]} />
                    <meshStandardMaterial color={accentColor} metalness={0.8} roughness={0.2} />
                  </mesh>
                )}
                {showcaseGeometry === "torus" && (
                  <mesh position={[0, 0.5, 0]} castShadow>
                    <torusKnotGeometry args={[0.9, 0.28, 128, 32]} />
                    <meshStandardMaterial color={accentColor} metalness={0.9} roughness={0.15} />
                  </mesh>
                )}
              </Float>

              {/* Pedestal Base */}
              <mesh position={[0, -0.6, 0]} receiveShadow>
                <cylinderGeometry args={[2.0, 2.2, 0.4, 64]} />
                <meshStandardMaterial
                  color={
                    pedestalType === "brushed_gold"
                      ? "#c5a059"
                      : pedestalType === "matte_carbon"
                      ? "#1e1e24"
                      : pedestalType === "obsidian"
                      ? "#08080a"
                      : "#27272a"
                  }
                  roughness={pedestalType === "glass" ? 0.1 : 0.4}
                  metalness={pedestalType === "brushed_gold" ? 0.9 : 0.2}
                />
              </mesh>

              <ContactShadows
                position={[0, -0.81, 0]}
                opacity={0.65}
                scale={10}
                blur={1.5}
                far={4}
              />

              <OrbitControls
                enablePan={false}
                minPolarAngle={Math.PI / 4}
                maxPolarAngle={Math.PI / 2.1}
                minDistance={3}
                maxDistance={8}
              />
            </Canvas>
          </div>
        </div>
      </div>
    </section>
  );
}
