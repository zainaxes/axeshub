"use client";

import React, { useRef, Suspense } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Float, ContactShadows, Environment, MeshReflectorMaterial } from "@react-three/drei";
import * as THREE from "three";
import type { HeroFloatingStageProps } from "./registry";

function ProceduralGeometry({ type, accentHex }: { type: string; accentHex: string }) {
  const meshRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.y += delta * 0.5;
    }
  });

  return (
    <group ref={meshRef}>
      {type === "crystal" && (
        <mesh castShadow receiveShadow>
          <octahedronGeometry args={[1.4, 0]} />
          <meshPhysicalMaterial
            color={accentHex}
            roughness={0.05}
            transmission={0.9}
            thickness={1.2}
            ior={1.6}
            envMapIntensity={2.5}
          />
        </mesh>
      )}

      {type === "torus" && (
        <mesh castShadow receiveShadow>
          <torusKnotGeometry args={[1, 0.32, 128, 32]} />
          <meshStandardMaterial
            color={accentHex}
            metalness={0.9}
            roughness={0.15}
            envMapIntensity={2.0}
          />
        </mesh>
      )}

      {type === "cube" && (
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.5, 1.5, 1.5]} />
          <meshStandardMaterial
            color={accentHex}
            metalness={0.8}
            roughness={0.25}
            envMapIntensity={1.8}
          />
        </mesh>
      )}

      {(type === "watch" || type === "sneaker") && (
        <group position={[0, 0.2, 0]}>
          {/* Main Core */}
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[1.2, 1.2, 0.4, 64]} />
            <meshStandardMaterial color="#18181b" metalness={0.9} roughness={0.2} />
          </mesh>
          {/* Accent Bezel */}
          <mesh position={[0, 0.21, 0]}>
            <torusGeometry args={[1.22, 0.08, 32, 64]} />
            <meshStandardMaterial color={accentHex} metalness={0.95} roughness={0.1} />
          </mesh>
        </group>
      )}
    </group>
  );
}

function Pedestal({ type }: { type: string }) {
  const isGlass = type === "glass";
  const isGold = type === "brushed_gold";
  const isObsidian = type === "obsidian";

  return (
    <group position={[0, -1.2, 0]}>
      {/* Top Disc */}
      <mesh receiveShadow position={[0, 0, 0]}>
        <cylinderGeometry args={[2.0, 2.2, 0.25, 64]} />
        {isGlass ? (
          <meshPhysicalMaterial
            color="#ffffff"
            transmission={0.85}
            opacity={1}
            roughness={0.1}
            ior={1.5}
            thickness={0.8}
          />
        ) : isGold ? (
          <meshStandardMaterial color="#d4af37" metalness={0.9} roughness={0.25} />
        ) : isObsidian ? (
          <meshStandardMaterial color="#09090b" metalness={0.95} roughness={0.1} />
        ) : (
          <meshStandardMaterial color="#27272a" metalness={0.5} roughness={0.6} />
        )}
      </mesh>

      {/* Base Pillar */}
      <mesh receiveShadow position={[0, -0.6, 0]}>
        <cylinderGeometry args={[1.6, 1.8, 1.0, 64]} />
        <meshStandardMaterial color="#111827" metalness={0.8} roughness={0.4} />
      </mesh>
    </group>
  );
}

export function HeroFloatingStage({
  headline = "Spatial Masterpiece",
  subheadline = "Engineered with sub-millimeter precision in WebGL.",
  badge = "Exclusive Edition",
  price,
  ctaText = "Acquire Now",
  ctaLink = "#buy",
  pedestalType = "glass",
  showcaseGeometry = "watch",
  accentHex = "#10b981",
  hdrEnv = "studio",
  cameraOrbitSpeed = 0.8,
  floatIntensity = 1.2,
}: HeroFloatingStageProps) {
  return (
    <section className="relative w-full min-h-[580px] lg:min-h-[700px] bg-neutral-950 text-white overflow-hidden flex flex-col justify-center">
      {/* Interactive 3D Canvas */}
      <div className="absolute inset-0 z-0 pointer-events-auto">
        <Canvas
          camera={{ position: [0, 1.5, 4.5], fov: 45 }}
          gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        >
          <ambientLight intensity={0.6} />
          <spotLight position={[5, 10, 5]} angle={0.3} penumbra={1} intensity={1.5} castShadow />
          <pointLight position={[-5, 3, -2]} intensity={0.8} color={accentHex} />

          <Suspense fallback={null}>
            <Environment preset={hdrEnv === "warehouse" ? "city" : hdrEnv} />

            <Float speed={cameraOrbitSpeed * 2} rotationIntensity={0.5} floatIntensity={floatIntensity}>
              <ProceduralGeometry type={showcaseGeometry} accentHex={accentHex} />
            </Float>

            <Pedestal type={pedestalType} />

            <ContactShadows
              position={[0, -1.35, 0]}
              opacity={0.7}
              scale={8}
              blur={2.5}
              far={4}
            />
          </Suspense>

          <OrbitControls
            enablePan={false}
            enableZoom={false}
            autoRotate={cameraOrbitSpeed > 0}
            autoRotateSpeed={cameraOrbitSpeed}
            maxPolarAngle={Math.PI / 2 + 0.1}
            minPolarAngle={Math.PI / 4}
          />
        </Canvas>
      </div>

      {/* Hero Content Overlay */}
      <div className="relative z-10 max-w-7xl mx-auto px-6 lg:px-8 py-20 pointer-events-none flex flex-col justify-end min-h-[500px]">
        <div className="max-w-xl backdrop-blur-md bg-black/40 border border-white/10 p-6 sm:p-8 rounded-2xl shadow-2xl pointer-events-auto">
          {badge && (
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider mb-4 border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              {badge}
            </div>
          )}

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white mb-3">
            {headline}
          </h1>

          <p className="text-sm sm:text-base text-neutral-300 mb-6 leading-relaxed">
            {subheadline}
          </p>

          <div className="flex flex-wrap items-center gap-4">
            {price && (
              <span className="text-2xl font-bold text-white tracking-tight">
                {price}
              </span>
            )}

            <a
              href={ctaLink}
              style={{ backgroundColor: accentHex }}
              className="inline-flex items-center justify-center px-6 py-3 rounded-xl font-medium text-black transition-all hover:opacity-90 active:scale-95 shadow-lg"
            >
              {ctaText}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
