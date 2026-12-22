"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { gsap } from "gsap";
import { CharacterBody, findRig, lerp, useCharacterMaterials, type Rig } from "./character-rig";

/**
 * A small stylised 3D student who walks in, waves at the headline, hops onto
 * it, sits on the edge, opens a laptop and keeps typing.
 *
 * Everything is built from primitives (no model download). The scene uses an
 * orthographic camera where 1 world unit = 1 CSS pixel, so the character can be
 * placed exactly on the headline text measured in the DOM.
 *
 * Character units: 1 = standing height; the root's origin is between the feet.
 */

export interface SceneLayout {
  /** canvas size in CSS px */
  width: number;
  height: number;
  /** the seat (top edge of the headline's last letter on line 1), canvas px */
  anchorX: number;
  anchorY: number;
  /** px per character unit */
  unit: number;
  /** how far below the seat the walking floor is, px */
  walkDrop: number;
}

interface Pose {
  x: number; // character units from the seat
  y: number;
  rotY: number;
  walk: number;
  wave: number;
  look: number;
  crouch: number;
  sit: number;
  lid: number;
  type: number;
}

function Character({ layout, reduced, onSettled }: { layout: SceneLayout; reduced: boolean; onSettled: () => void }) {
  const root = useRef<THREE.Group>(null);
  const rig = useRef<Rig | null>(null);
  const laptop = useRef<THREE.Group>(null);
  const lid = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.PointLight>(null);
  const screen = useRef<THREE.MeshStandardMaterial>(null);
  const { mats, shadowTex } = useCharacterMaterials();

  // Where things are, in character units, relative to the seat.
  const startX = (layout.width - layout.anchorX) / layout.unit + 0.7; // just outside the right edge
  const edgeX = 0.62; // beside the end of the headline
  const floorY = -layout.walkDrop / layout.unit;
  const facingLeft = -Math.PI / 2;
  const seated = 0.78; // faces front-right, legs hang past the last letter

  const pose = useRef<Pose>({ x: startX, y: floorY, rotY: facingLeft, walk: 1, wave: 0, look: 0, crouch: 0, sit: 0, lid: 0, type: 0 });

  useEffect(() => {
    const p = pose.current;
    if (reduced) {
      Object.assign(p, { x: 0, y: 0, rotY: seated, walk: 0, wave: 0, look: 0, crouch: 0, sit: 1, lid: 1, type: 0 });
      onSettled();
      return;
    }
    Object.assign(p, { x: startX, y: floorY, rotY: facingLeft, walk: 1, wave: 0, look: 0, crouch: 0, sit: 0, lid: 0, type: 0 });
    const walkTime = Math.min(3.2, Math.max(1.6, (startX - edgeX) * 0.42));
    const tl = gsap.timeline({ delay: 0.25, onComplete: onSettled });
    tl.to(p, { x: edgeX, duration: walkTime, ease: "none" })
      // slow down, turn towards the headline and look up at it
      .to(p, { walk: 0, duration: 0.35, ease: "power1.out" }, "-=0.25")
      .to(p, { rotY: -0.35, look: 1, duration: 0.45, ease: "power2.out" })
      // a friendly wave
      .to(p, { wave: 1, duration: 0.3, ease: "back.out(2)" })
      .to(p, { wave: 0, duration: 0.3, ease: "power2.in" }, "+=0.9")
      // crouch, hop up onto the letters and land on the seat
      .to(p, { look: 0, crouch: 1, rotY: -0.9, duration: 0.25, ease: "power2.in" })
      .to(p, { x: 0, duration: 0.5, ease: "power1.inOut" }, "hop")
      .to(p, { y: 0.42, duration: 0.25, ease: "power2.out" }, "hop")
      .to(p, { y: 0, duration: 0.25, ease: "power2.in" }, "hop+=0.25")
      .to(p, { crouch: 0, duration: 0.2, ease: "power2.out" }, "hop+=0.05")
      .to(p, { crouch: 0.5, duration: 0.1, ease: "power1.out" }, "hop+=0.5")
      // turn to face the viewer and sit down on the edge
      .to(p, { rotY: seated, crouch: 0, duration: 0.45, ease: "power2.inOut" })
      .to(p, { sit: 1, duration: 0.7, ease: "power2.inOut" }, "-=0.15")
      // open the laptop, then start typing
      .to(p, { lid: 1, duration: 0.6, ease: "back.out(1.2)" }, "+=0.1")
      .to(p, { type: 1, duration: 0.4, ease: "power1.out" }, "+=0.15");
    return () => {
      tl.kill();
    };
    // Layout changes during the intro only move the end points; the timeline is not restarted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  useFrame(({ clock }) => {
    const p = pose.current;
    const t = clock.elapsedTime;
    const u = layout.unit;
    if (!root.current) return;
    rig.current ??= findRig(root.current);
    if (!rig.current) return;
    const { hips, head, armL, armR, elbowL, elbowR, legL, legR, kneeL, kneeR } = rig.current;

    root.current.position.set(p.x * u, p.y * u, 0);
    root.current.rotation.y = p.rotY;
    root.current.scale.setScalar(u);

    const phase = t * 9;
    const sw = Math.sin(phase) * p.walk;
    const breathe = Math.sin(t * 2.1) * 0.006;
    const hopSquash = p.crouch;

    hips.position.y = lerp(0.43, 0.075, p.sit) - hopSquash * 0.07 + Math.abs(Math.sin(phase)) * 0.02 * p.walk;
    hips.children[0].scale.y = 1 + breathe * 3;

    // legs: swing while walking, fold while crouching, bend over the edge when seated
    const thigh = (side: number) => side * sw * 0.6 * (1 - p.sit) - 1.5 * p.sit - 0.55 * hopSquash;
    const knee = (side: number) =>
      Math.max(0, Math.sin(phase + (side > 0 ? 1.3 : 1.3 + Math.PI))) * 0.85 * p.walk + 1.42 * p.sit + 1.0 * hopSquash + Math.sin(t * 1.3 + side) * 0.06 * p.sit;
    legL.rotation.x = thigh(1);
    legR.rotation.x = thigh(-1);
    kneeL.rotation.x = knee(1);
    kneeR.rotation.x = knee(-1);

    // arms: left swings or waves; right carries the laptop; both type when seated
    const tap = (k: number) => Math.sin(t * 17 + k) * 0.08 * p.type;
    armL.rotation.x = -sw * 0.55 * (1 - p.sit) - 0.75 * p.sit;
    armL.rotation.z = 0.1 + p.wave * 2.5;
    elbowL.rotation.x = -0.3 * (1 - p.sit) - 0.65 * p.sit + tap(0);
    elbowL.rotation.z = p.wave * Math.sin(t * 13) * 0.5;
    armR.rotation.x = -0.12 * (1 - p.sit) - 0.75 * p.sit;
    armR.rotation.z = -0.14 * (1 - p.sit) - 0.1 * p.sit;
    elbowR.rotation.x = -1.15 * (1 - p.sit) - 0.65 * p.sit + tap(2.1);

    // head: looks up at the headline, down at the screen while typing,
    // sways a little and now and then glances at the visitor
    const glance = p.type * Math.max(0, Math.sin(t * 0.55) ** 12);
    head.rotation.x = -0.45 * p.look + 0.28 * p.type * (1 - glance) + Math.sin(t * 1.7) * 0.02;
    head.rotation.y = Math.sin(t * 0.6) * 0.1 * p.type - 0.7 * glance + (p.wave > 0 ? 0.25 * p.wave : 0);
    head.rotation.z = Math.sin(t * 0.9) * 0.04 * p.type;

    // laptop: under the right arm while walking, on the lap when seated
    const s = p.sit;
    laptop.current!.position.set(lerp(-0.215, 0, s), lerp(0.31, 0.205, s), lerp(0.03, 0.19, s));
    laptop.current!.rotation.set(0, 0, lerp(Math.PI / 2, 0, s));
    lid.current!.rotation.x = 1.85 * p.lid;
    if (screen.current) screen.current.emissiveIntensity = 0.25 + 1.1 * p.lid + Math.sin(t * 3) * 0.05 * p.type;
    if (glow.current) glow.current.intensity = 0.9 * p.lid;

    // contact shadow under whatever it stands or sits on
    shadow.current!.scale.setScalar(lerp(0.32, 0.46, s) * (1 - hopSquash * 0.1) * (p.y > 0.05 && p.y < 0.4 ? 0.8 : 1));
  });

  return (
    <group position={[layout.anchorX - layout.width / 2, layout.height / 2 - layout.anchorY, 0]}>
      <group ref={root}>
        <mesh ref={shadow} rotation-x={-Math.PI / 2} position-y={0.003}>
          <planeGeometry args={[1, 0.7]} />
          <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
        </mesh>

        <CharacterBody mats={mats} />

        {/* laptop */}
        <group ref={laptop}>
          <mesh material={mats.laptop}>
            <boxGeometry args={[0.3, 0.016, 0.2]} />
          </mesh>
          <mesh material={mats.dark} position={[0, 0.0085, -0.015]}>
            <boxGeometry args={[0.26, 0.002, 0.12]} />
          </mesh>
          {/* hinge on the far edge, so the screen opens towards the character */}
          <group ref={lid} position={[0, 0.009, 0.1]}>
            <mesh material={mats.laptop} position={[0, 0.006, -0.1]}>
              <boxGeometry args={[0.3, 0.012, 0.2]} />
            </mesh>
            {/* screen, on the inside of the lid */}
            <mesh position={[0, -0.0005, -0.1]} rotation-x={Math.PI / 2}>
              <planeGeometry args={[0.27, 0.17]} />
              <meshStandardMaterial ref={screen} color="#0b1f3a" emissive="#6ea8ff" emissiveIntensity={0.25} side={THREE.DoubleSide} />
            </mesh>
            {/* little glowing logo on the back */}
            <mesh position={[0, 0.0125, -0.1]} rotation-x={-Math.PI / 2}>
              <circleGeometry args={[0.022, 18]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            <pointLight ref={glow} position={[0, -0.08, -0.12]} color="#8fbaff" intensity={0} distance={0.9} decay={2} />
          </group>
        </group>
      </group>
    </group>
  );
}

/** Renders only when there is something to show; idle typing runs at ~30fps. */
function Driver({ active, settled }: { active: boolean; settled: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let frame = 0;
    const loop = () => {
      frame++;
      if (!settled || frame % 2 === 0) invalidate();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [active, settled, invalidate]);
  return null;
}

export default function HeroCharacterScene({
  layout,
  reduced,
  active,
  onReady,
}: {
  layout: SceneLayout;
  reduced: boolean;
  active: boolean;
  onReady?: () => void;
}) {
  const [settled, setSettled] = useState(false);

  return (
    <Canvas
      orthographic
      frameloop="demand"
      dpr={[1, 1.75]}
      gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
      camera={{ position: [0, 260, 1000], zoom: 1, near: 1, far: 4000 }}
      onCreated={({ camera, gl }) => {
        camera.lookAt(0, 0, 0);
        gl.setClearColor(0x000000, 0);
        onReady?.();
      }}
      style={{ width: layout.width, height: layout.height, pointerEvents: "none" }}
      aria-hidden
    >
      <hemisphereLight args={["#ffffff", "#9db7e8", 1.15]} />
      <directionalLight position={[-300, 500, 600]} intensity={2.2} />
      <directionalLight position={[400, 200, -300]} intensity={1.2} color="#7fb0ff" />
      <Character layout={layout} reduced={reduced} onSettled={() => setSettled(true)} />
      <Driver active={active && !(reduced && settled)} settled={settled || reduced} />
      {reduced ? <Invalidate when={settled} /> : null}
    </Canvas>
  );
}

function Invalidate({ when }: { when: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    invalidate();
  }, [when, invalidate]);
  return null;
}

