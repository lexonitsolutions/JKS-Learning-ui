"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { CharacterBody, findRig, lerp, useCharacterMaterials, type Rig } from "./character-rig";

/**
 * The same JKS student as the hero, lounging on top of the "AI Mock Interview"
 * nav label: lying on their belly, chin in hands, feet kicking in the air, with
 * a "typing…" bubble popping up now and then as if mid-interview.
 *
 * Hover or keyboard focus on the link (`excited`): they prop up, wave and kick
 * faster, and the bubble turns blue.
 *
 * Orthographic camera, 1 world unit = 1 CSS px. The label's top edge is the
 * canvas's `surfaceY` px from the top.
 */

export interface NavSceneLayout {
  width: number;
  height: number;
  /** px per character unit */
  unit: number;
  /** where the body lies, from the canvas's top-left, px */
  anchorX: number;
  surfaceY: number;
}

const easeOutBack = (x: number) => {
  const c1 = 1.9;
  const c3 = c1 + 1;
  return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2;
};
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

function Lounger({
  layout,
  reduced,
  excitedRef,
}: {
  layout: NavSceneLayout;
  reduced: boolean;
  excitedRef: React.RefObject<boolean>;
}) {
  const rig = useRef<Rig | null>(null);
  const { mats, shadowTex } = useCharacterMaterials();
  const root = useRef<THREE.Group>(null);
  const lying = useRef<THREE.Group>(null);
  const bubble = useRef<THREE.Group>(null);
  const dots = useRef<THREE.Mesh[]>([]);
  const dotMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.5 }), []);
  const dotColors = useMemo(() => [new THREE.Color("#334155"), new THREE.Color("#1e5eff")] as const, []);
  useEffect(() => () => dotMat.dispose(), [dotMat]);
  const excite = useRef(0);
  const kick = useRef(0);
  const start = useRef<number | null>(null);

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    if (start.current === null) start.current = t;
    const u = layout.unit;
    if (!root.current || !lying.current) return;
    rig.current ??= findRig(lying.current);
    if (!rig.current) return;
    const { head, armL, armR, elbowL, elbowR, legL, legR, kneeL, kneeR } = rig.current;

    // ease the hover state in and out
    const target = excitedRef.current ? 1 : 0;
    excite.current += (target - excite.current) * Math.min(1, delta * 7);
    const e = reduced ? 0 : excite.current;

    // pop in from above with a little bounce
    const intro = reduced ? 1 : clamp01((t - start.current) / 0.75);
    const pop = easeOutBack(intro);

    root.current.position.set(layout.anchorX - layout.width / 2, layout.height / 2 - layout.surfaceY + u * 0.08 + (1 - intro) * u * 0.5, 0);
    root.current.scale.setScalar(u * Math.max(0.001, pop));
    root.current.rotation.y = -0.55 + Math.sin(t * 0.4) * 0.04 * (1 - e);

    // lying on the belly, head towards the viewer; props up higher when excited
    const breathe = reduced ? 0 : Math.sin(t * 2.2) * 0.01;
    lying.current.rotation.x = Math.PI / 2 - 0.12 * e;
    lying.current.position.set(0, 0.12 + breathe + 0.03 * e, -0.32);

    // feet kicking in the air, alternately; faster when excited
    kick.current += delta * (reduced ? 0 : lerp(4.2, 9, e));
    const k = kick.current;
    legL.rotation.x = 0.08;
    legR.rotation.x = 0.08;
    legL.rotation.z = 0.06;
    legR.rotation.z = -0.06;
    kneeL.rotation.x = 1.45 + Math.sin(k) * 0.55;
    kneeR.rotation.x = 1.45 + Math.sin(k + Math.PI) * 0.55;
    // crossed ankles now and then
    kneeL.rotation.z = Math.max(0, Math.sin(t * 0.35)) * 0.25 * (1 - e);

    // propped on elbows, chin resting in the hands; right hand waves on hover
    armL.rotation.set(-1.4, 0, 0.32);
    elbowL.rotation.set(-2.45, 0, 0);
    armR.rotation.set(lerp(-1.4, -1.55, e), 0, lerp(-0.32, -0.5, e));
    elbowR.rotation.set(lerp(-2.45, -1.6, e), 0, e * Math.sin(t * 14) * 0.55);

    // head: looks out at the visitor, tilts thoughtfully, nods along to the bubble
    const think = reduced ? 0 : Math.sin(t * 0.8);
    head.rotation.x = lerp(-1.22, -1.4, e) + (reduced ? 0 : Math.sin(t * 3.1) * 0.025);
    head.rotation.y = 0.35 * (1 - e) + think * 0.12;
    head.rotation.z = think * 0.1 * (1 - e) + 0.15 * e;

    // "typing…" bubble: pops up every few seconds, always up while hovered
    if (bubble.current) {
      const cycle = reduced ? 1 : Math.max(Math.sin(t * 0.9) * 1.6 - 0.3, 0);
      const show = Math.max(clamp01(cycle), e) * intro;
      bubble.current.scale.setScalar(Math.max(0.001, show * 0.62));
      dots.current.forEach((d, i) => {
        if (d) d.position.y = reduced ? 0 : Math.max(0, Math.sin(t * 7 - i * 0.9)) * 0.035;
      });
      dotMat.color.lerpColors(dotColors[0], dotColors[1], e);
    }
  });

  return (
    <group ref={root}>
      {/* soft shadow where the body rests on the letters */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.002, -0.05]}>
        <planeGeometry args={[0.6, 1.15]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>

      <group ref={lying}>
        <CharacterBody mats={mats} />
      </group>

      {/* speech bubble above the head */}
      <group ref={bubble} position={[0.12, 0.49, 0.16]} rotation-y={0.55}>
        <mesh material={mats.white} scale={[0.27, 0.17, 0.06]}>
          <sphereGeometry args={[1, 20, 14]} />
        </mesh>
        <mesh material={mats.white} position={[-0.2, -0.14, 0]} scale={0.05}>
          <sphereGeometry args={[1, 10, 8]} />
        </mesh>
        <mesh material={mats.white} position={[-0.27, -0.21, 0]} scale={0.028}>
          <sphereGeometry args={[1, 10, 8]} />
        </mesh>
        {[-1, 0, 1].map((i) => (
          <mesh
            key={i}
            ref={(m) => {
              if (m) dots.current[i + 1] = m;
            }}
            material={dotMat}
            position={[i * 0.09, 0, 0.065]}
            scale={0.03}
          >
            <sphereGeometry args={[1, 10, 8]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** Redraws at ~30fps while the page is visible; once for reduced motion. */
function Driver({ active, reduced }: { active: boolean; reduced: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (!active) return;
    if (reduced) {
      invalidate();
      return;
    }
    let raf = 0;
    let frame = 0;
    const loop = () => {
      if (frame++ % 2 === 0) invalidate();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [active, reduced, invalidate]);
  return null;
}

export default function NavCharacterScene({
  layout,
  reduced,
  active,
  excitedRef,
  onReady,
}: {
  layout: NavSceneLayout;
  reduced: boolean;
  active: boolean;
  excitedRef: React.RefObject<boolean>;
  onReady?: () => void;
}) {
  return (
    <Canvas
      orthographic
      frameloop="demand"
      dpr={[1, 2]}
      gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
      camera={{ position: [0, 300, 1000], zoom: 1, near: 1, far: 4000 }}
      onCreated={({ camera, gl }) => {
        camera.lookAt(0, 0, 0);
        gl.setClearColor(0x000000, 0);
        onReady?.();
      }}
      style={{ width: layout.width, height: layout.height, pointerEvents: "none" }}
      aria-hidden
    >
      <hemisphereLight args={["#ffffff", "#9db7e8", 1.25]} />
      <directionalLight position={[-300, 500, 600]} intensity={2.2} />
      <directionalLight position={[400, 200, -300]} intensity={1.1} color="#7fb0ff" />
      <Lounger layout={layout} reduced={reduced} excitedRef={excitedRef} />
      <Driver active={active} reduced={reduced} />
    </Canvas>
  );
}
