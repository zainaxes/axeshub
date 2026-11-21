"use client";

import React, { useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Environment } from "@react-three/drei";
import * as THREE from "three";
import type { InteractiveClothTryOnProps } from "./registry";

function ProceduralClothMesh({
  colorHex,
  fabricType,
  windVelocity,
  roughness,
  sheenIntensity,
}: {
  colorHex: string;
  fabricType: string;
  windVelocity: number;
  roughness: number;
  sheenIntensity: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null);

  // Generate a plane with sufficient subdivisions for cloth wave animation
  const geom = useMemo(() => new THREE.PlaneGeometry(2.4, 2.4, 32, 32), []);

  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    const t = clock.getElapsedTime() * (windVelocity * 1.5 + 0.5);
    const pos = meshRef.current.geometry.attributes.position;

    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i);
      const v = pos.getY(i);
      // Continuous sinusoidal drape ripples
      const wave =
        Math.sin(u * 3 + t) * 0.15 +
        Math.cos(v * 2.5 + t * 0.8) * 0.12 * Math.sin(t * 0.5);
      pos.setZ(i, wave);
    }
    pos.needsUpdate = true;
    meshRef.current.geometry.computeVertexNormals();
  });

  const isSilk = fabricType === "silk";
  const isLeather = fabricType === "leather";

  return (
    <mesh ref={meshRef} geometry={geom} castShadow receiveShadow rotation={[-Math.PI / 6, 0, 0]}>
      <meshStandardMaterial
        color={colorHex}
        roughness={isLeather ? 0.4 : isSilk ? 0.2 : roughness}
        metalness={isLeather ? 0.3 : isSilk ? 0.5 : 0.05}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

export function InteractiveClothTryOn({
  heading = "Fabric & Draping Simulator",
  subheading = "Inspect weave textures, tension, and light reflections.",
  fabricType = "silk",
  colorHex = "#0C5132",
  windVelocity = 1.0,
  roughness = 0.3,
  sheenIntensity = 1.5,
  allowInteractiveStretch = true,
}: InteractiveClothTryOnProps) {
  return (
    <div className="w-full bg-neutral-900 border border-neutral-800 rounded-3xl p-6 sm:p-8 my-8 shadow-xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight">{heading}</h3>
          <p className="text-xs sm:text-sm text-neutral-400 mt-1">{subheading}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3 py-1 rounded-full text-xs font-semibold capitalize bg-neutral-800 text-emerald-400 border border-neutral-700">
            Fabric: {fabricType}
          </span>
          <span
            className="w-4 h-4 rounded-full border border-white/20"
            style={{ backgroundColor: colorHex }}
            title={colorHex}
          />
        </div>
      </div>

      <div className="relative w-full h-[360px] sm:h-[440px] rounded-2xl bg-neutral-950 overflow-hidden border border-neutral-800/80">
        <Canvas
          camera={{ position: [0, 0, 3.6], fov: 45 }}
          gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        >
          <ambientLight intensity={0.8} />
          <directionalLight position={[4, 5, 4]} intensity={1.8} castShadow />
          <pointLight position={[-3, -2, 2]} color={colorHex} intensity={0.9} />

          <Environment preset="studio" />

          <ProceduralClothMesh
            colorHex={colorHex}
            fabricType={fabricType}
            windVelocity={windVelocity}
            roughness={roughness}
            sheenIntensity={sheenIntensity}
          />

          <OrbitControls
            enablePan={false}
            enableZoom={allowInteractiveStretch}
            maxPolarAngle={Math.PI / 2 + 0.2}
            minPolarAngle={Math.PI / 4}
          />
        </Canvas>

        <div className="absolute bottom-3 left-4 text-[11px] text-neutral-500 font-mono pointer-events-none select-none">
          Dynamic physics mesh • Interactive drape preview
        </div>
      </div>
    </div>
  );
}
