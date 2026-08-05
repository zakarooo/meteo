"use client";

import { useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Lightformer,
  Sparkles,
} from "@react-three/drei";
import { EffectComposer, Bloom } from "@react-three/postprocessing";
import { useScrollStore } from "@/lib/scrollStore";

function WeatherGlobe() {
  const group = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  const glow = useRef<THREE.MeshStandardMaterial>(null);
  const reduced = useRef(false);

  if (typeof window !== "undefined") {
    reduced.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
  }

  useFrame((state, dt) => {
    const p = useScrollStore.getState().hero;

    const damp = THREE.MathUtils.damp;
    const idle = reduced.current ? 0 : 0.06;

    if (group.current) {
      group.current.rotation.y = damp(
        group.current.rotation.y,
        p * Math.PI * 2.5,
        4,
        dt,
      ) + dt * idle;
      group.current.rotation.x = damp(
        group.current.rotation.x,
        p * 0.35,
        3,
        dt,
      );
      group.current.position.y = damp(
        group.current.position.y,
        -p * 0.5,
        3,
        dt,
      );
      group.current.scale.setScalar(damp(group.current.scale.x, 1 + p * 0.08, 3, dt));
    }

    if (ring.current) {
      const targetX = THREE.MathUtils.degToRad(72) + p * 0.5;
      ring.current.rotation.x = damp(ring.current.rotation.x, targetX, 3, dt);
      ring.current.rotation.z = damp(ring.current.rotation.z, p * 0.8, 3, dt);
    }

    if (mat.current) {
      mat.current.metalness = damp(mat.current.metalness, 0.15 + p * 0.55, 2, dt);
      mat.current.roughness = damp(mat.current.roughness, 0.45 - p * 0.3, 2, dt);
      mat.current.emissiveIntensity = damp(mat.current.emissiveIntensity, 0.05 + p * 0.25, 2, dt);
    }

    if (glow.current) {
      glow.current.emissiveIntensity = damp(glow.current.emissiveIntensity, 0.35 + p * 0.9, 2, dt);
    }

    state.camera.position.z = damp(state.camera.position.z, 6 - p * 2.4, 2, dt);
    state.camera.position.y = damp(state.camera.position.y, p * 0.3, 2, dt);
    state.camera.lookAt(0, 0, 0);
  });

  return (
    <group ref={group}>
      <mesh>
        <icosahedronGeometry args={[1.35, 24]} />
        <meshStandardMaterial
          ref={mat}
          color="#0891b2"
          metalness={0.15}
          roughness={0.45}
          emissive="#0ea5e9"
          emissiveIntensity={0.05}
          envMapIntensity={1.3}
        />
      </mesh>
      <mesh>
        <icosahedronGeometry args={[1.37, 1]} />
        <meshStandardMaterial
          ref={glow}
          color="#0b1220"
          emissive="#22d3ee"
          emissiveIntensity={0.35}
          wireframe
          transparent
          opacity={0.55}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={ring} rotation={[THREE.MathUtils.degToRad(72), 0, 0]}>
        <torusGeometry args={[2.15, 0.02, 8, 180]} />
        <meshStandardMaterial
          color="#7dd3fc"
          emissive="#0ea5e9"
          emissiveIntensity={0.8}
          metalness={0.9}
          roughness={0.15}
        />
      </mesh>
      <Sparkles
        count={60}
        scale={[5, 4, 3]}
        size={2.5}
        speed={reduced.current ? 0 : 0.4}
        opacity={0.6}
        color="#67e8f9"
      />
    </group>
  );
}

export default function HeroScene() {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 6], fov: 35 }}
      gl={{
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      }}
      style={{ pointerEvents: "none" }}
    >
      <ambientLight intensity={0.4} />
      <directionalLight position={[6, 9, 5]} intensity={2.5} color="#fff4e6" />
      <directionalLight position={[-7, -2, -4]} intensity={0.6} color="#0ea5e9" />
      <pointLight position={[-6, -3, -4]} intensity={6} color="#0ea5e9" />
      <pointLight position={[6, -4, 2]} intensity={3} color="#8b5cf6" />
      <spotLight position={[0, 4, -8]} intensity={8} angle={0.4} color="#38bdf8" />

      <WeatherGlobe />

      <ContactShadows
        position={[0, -2, 0]}
        opacity={0.55}
        scale={12}
        blur={2.4}
        far={4}
        color="#000000"
      />

      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.5}
          position={[0, 6, -2]}
          rotation-x={-Math.PI / 2}
          scale={[8, 8, 1]}
          color="#ffffff"
        />
        <Lightformer
          form="rect"
          intensity={3}
          position={[-6, 2, 3]}
          rotation-y={Math.PI / 2}
          scale={[6, 3, 1]}
          color="#7dd3fc"
        />
        <Lightformer
          form="rect"
          intensity={1.5}
          position={[6, -2, 2]}
          rotation-y={-Math.PI / 2}
          scale={[4, 4, 1]}
          color="#a5b4fc"
        />
      </Environment>

      <EffectComposer multisampling={4}>
        <Bloom
          mipmapBlur
          intensity={0.6}
          luminanceThreshold={0.5}
          radius={0.8}
        />
      </EffectComposer>
    </Canvas>
  );
}
