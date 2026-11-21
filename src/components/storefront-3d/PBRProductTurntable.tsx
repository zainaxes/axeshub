"use client";

import React, { useRef, Suspense } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, ContactShadows, Environment } from "@react-three/drei";
import * as THREE from "three";
import type { PBRProductTurntableProps } from "./registry";

function TurntableModel({
  accentHex,
  roughness,
  metalness,
  fallbackGeometry,
}: {
  accentHex: string;
  roughness: number;
  metalness: number;
  fallbackGeometry: string;
}) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.2;
    }
  });

  return (
    <group ref={groupRef} position={[0, 0.4, 0]}>
      {fallbackGeometry === "ring" ? (
        <mesh castShadow receiveShadow>
          <torusGeometry args={[1.1, 0.25, 32, 100]} />
          <meshStandardMaterial
            color={accentHex}
            metalness={metalness}
            roughness={roughness}
            envMapIntensity={2.0}
          />
        </mesh>
      ) : fallbackGeometry === "perfume" ? (
        <group>
          {/* Glass Bottle */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.2, 1.8, 0.8]} />
            <meshPhysicalMaterial
              color="#ffffff"
              transmission={0.9}
              opacity={1}
              roughness={roughness}
              ior={1.5}
            />
          </mesh>
          {/* Cap */}
          <mesh position={[0, 1.2, 0]}>
            <cylinderGeometry args={[0.3, 0.3, 0.6, 32]} />
            <meshStandardMaterial color={accentHex} metalness={metalness} roughness={roughness} />
          </mesh>
        </group>
      ) : (
        /* Watch / General Geometry */
        <group>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[1.3, 1.3, 0.35, 64]} />
            <meshStandardMaterial color="#18181b" metalness={metalness} roughness={roughness} />
          </mesh>
          <mesh position={[0, 0.18, 0]}>
            <torusGeometry args={[1.32, 0.07, 32, 64]} />
            <meshStandardMaterial color={accentHex} metalness={0.98} roughness={0.1} />
          </mesh>
        </group>
      )}
    </group>
  );
}

export function PBRProductTurntable({
  title = "360° Studio Inspection",
  subtitle = "Drag or swipe to rotate with physically based lighting.",
  fallbackGeometry = "watch",
  accentHex = "#d4af37",
  materialRoughness = 0.2,
  materialMetalness = 0.85,
  lightingPreset = "cyber-studio",
  autoRotate = true,
  autoRotateSpeed = 1.5,
  enableZoom = true,
  showPedestal = true,
}: PBRProductTurntableProps) {
  const envPreset =
    lightingPreset === "cyber-studio"
      ? "city"
      : lightingPreset === "warm-editorial"
      ? "sunset"
      : "studio";

  return (
    <div className="w-full bg-neutral-900 border border-neutral-800 rounded-3xl p-6 sm:p-8 my-8 shadow-xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight">{title}</h3>
          <p className="text-xs sm:text-sm text-neutral-400 mt-1">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full text-xs font-mono bg-neutral-800 text-neutral-300 border border-neutral-700">
            PBR: R-{materialRoughness.toFixed(2)} | M-{materialMetalness.toFixed(2)}
          </span>
          <span className="px-2.5 py-1 rounded-full text-xs font-medium uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            60 FPS
          </span>
        </div>
      </div>

      <div className="relative w-full h-[380px] sm:h-[480px] rounded-2xl bg-neutral-950 overflow-hidden border border-neutral-800/80">
        <Canvas
          camera={{ position: [0, 2, 4], fov: 45 }}
          gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        >
          <ambientLight intensity={0.7} />
          <directionalLight position={[6, 8, 5]} intensity={1.5} castShadow />
          <pointLight position={[-4, 2, -3]} color={accentHex} intensity={1.2} />

          <Suspense fallback={null}>
            <Environment preset={envPreset} />

            <TurntableModel
              accentHex={accentHex}
              roughness={materialRoughness}
              metalness={materialMetalness}
              fallbackGeometry={fallbackGeometry}
            />

            {showPedestal && (
              <mesh receiveShadow position={[0, -0.6, 0]}>
                <cylinderGeometry args={[2.0, 2.2, 0.4, 64]} />
                <meshStandardMaterial color="#171717" roughness={0.7} metalness={0.2} />
              </mesh>
            )}

            <ContactShadows position={[0, -0.8, 0]} opacity={0.65} scale={6} blur={2} />
          </Suspense>

          <OrbitControls
            enablePan={false}
            enableZoom={enableZoom}
            autoRotate={autoRotate}
            autoRotateSpeed={autoRotateSpeed}
            maxPolarAngle={Math.PI / 2 + 0.05}
          />
        </Canvas>

        <div className="absolute bottom-3 left-4 text-[11px] text-neutral-500 font-mono pointer-events-none select-none">
          Click & drag to rotate • Scroll to zoom
        </div>
      </div>
    </div>
  );
}
