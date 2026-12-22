"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";

/**
 * The stylised JKS student shared by the 3D scenes on the landing page
 * (the hero headline and the "AI Mock Interview" nav link). Built from
 * primitives, so nothing is downloaded. Character units: 1 = standing height,
 * origin between the feet, facing +z.
 */

const SKIN = "#f1c29b";
const HAIR = "#2a1b14";
const SHIRT = "#1e5eff";
const PANTS = "#0b1f3a";
const SHOE = "#f5f8ff";
const LAPTOP = "#c9d2de";

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export type CharacterMaterials = ReturnType<typeof makeMaterials>;

function makeMaterials() {
  return {
    skin: new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.62 }),
    hair: new THREE.MeshStandardMaterial({ color: HAIR, roughness: 0.85 }),
    shirt: new THREE.MeshStandardMaterial({ color: SHIRT, roughness: 0.55 }),
    pants: new THREE.MeshStandardMaterial({ color: PANTS, roughness: 0.7 }),
    shoe: new THREE.MeshStandardMaterial({ color: SHOE, roughness: 0.45 }),
    laptop: new THREE.MeshStandardMaterial({ color: LAPTOP, roughness: 0.32, metalness: 0.55 }),
    dark: new THREE.MeshStandardMaterial({ color: "#111827", roughness: 0.5 }),
    white: new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.4 }),
  };
}

function shadowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  grd.addColorStop(0, "rgba(11,31,58,0.55)");
  grd.addColorStop(1, "rgba(11,31,58,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Materials and the soft contact-shadow texture, disposed on unmount. */
export function useCharacterMaterials() {
  const mats = useMemo(() => makeMaterials(), []);
  const shadowTex = useMemo(() => shadowTexture(), []);
  useEffect(
    () => () => {
      Object.values(mats).forEach((m) => m.dispose());
      shadowTex.dispose();
    },
    [mats, shadowTex],
  );
  return { mats, shadowTex };
}

export type JointName = "hips" | "head" | "armL" | "armR" | "elbowL" | "elbowR" | "legL" | "legR" | "kneeL" | "kneeR";
export type Rig = Record<JointName, THREE.Object3D>;
const JOINTS: JointName[] = ["hips", "head", "armL", "armR", "elbowL", "elbowR", "legL", "legR", "kneeL", "kneeR"];

/** Looks the named joints up under `root` (call once, from a frame callback). */
export function findRig(root: THREE.Object3D): Rig | null {
  const rig = {} as Rig;
  for (const j of JOINTS) {
    const o = root.getObjectByName(j);
    if (!o) return null;
    rig[j] = o;
  }
  return rig;
}

/** The jointed body: hips > torso, head, shoulders > elbows, hips > knees. */
export function CharacterBody({ mats }: { mats: CharacterMaterials }) {
  return (
        <group name="hips">
          {/* torso */}
          <mesh material={mats.shirt} position-y={0.2}>
            <capsuleGeometry args={[0.125, 0.17, 6, 14]} />
          </mesh>
          {/* collar */}
          <mesh material={mats.shirt} position={[0, 0.355, 0]}>
            <cylinderGeometry args={[0.06, 0.08, 0.04, 14]} />
          </mesh>
          {/* hip block in trouser colour */}
          <mesh material={mats.pants} position-y={0.04}>
            <capsuleGeometry args={[0.118, 0.04, 6, 14]} />
          </mesh>

          {/* head */}
          <group name="head" position-y={0.4}>
            <mesh material={mats.skin} position-y={0.12}>
              <sphereGeometry args={[0.145, 22, 18]} />
            </mesh>
            <mesh material={mats.hair} position={[0, 0.17, -0.012]} scale={[1.06, 0.86, 1.06]}>
              <sphereGeometry args={[0.145, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            </mesh>
            <mesh material={mats.hair} position={[0.04, 0.215, 0.1]} rotation={[0.5, 0, -0.4]}>
              <sphereGeometry args={[0.06, 12, 10]} />
            </mesh>
            {[-1, 1].map((side) => (
              <group key={side}>
                <mesh material={mats.dark} position={[side * 0.05, 0.125, 0.133]}>
                  <sphereGeometry args={[0.017, 10, 8]} />
                </mesh>
                <mesh material={mats.skin} position={[side * 0.142, 0.115, 0]}>
                  <sphereGeometry args={[0.03, 10, 8]} />
                </mesh>
              </group>
            ))}
            <mesh material={mats.dark} position={[0, 0.068, 0.137]} rotation-z={Math.PI}>
              <torusGeometry args={[0.025, 0.006, 6, 12, Math.PI]} />
            </mesh>
          </group>

          {/* arms */}
          {(
            [
              [1, "armL", "elbowL"],
              [-1, "armR", "elbowR"],
            ] as const
          ).map(([side, arm, elbow]) => (
            <group key={side} name={arm} position={[side * 0.165, 0.335, 0]}>
              <mesh material={mats.shirt} position-y={-0.065}>
                <capsuleGeometry args={[0.045, 0.1, 4, 10]} />
              </mesh>
              <group name={elbow} position-y={-0.15}>
                <mesh material={mats.skin} position-y={-0.06}>
                  <capsuleGeometry args={[0.038, 0.09, 4, 10]} />
                </mesh>
                <mesh material={mats.skin} position-y={-0.135}>
                  <sphereGeometry args={[0.042, 12, 10]} />
                </mesh>
              </group>
            </group>
          ))}

          {/* legs */}
          {(
            [
              [1, "legL", "kneeL"],
              [-1, "legR", "kneeR"],
            ] as const
          ).map(([side, leg, knee]) => (
            <group key={side} name={leg} position={[side * 0.065, 0.02, 0]}>
              <mesh material={mats.pants} position-y={-0.1}>
                <capsuleGeometry args={[0.058, 0.13, 4, 10]} />
              </mesh>
              <group name={knee} position-y={-0.2}>
                <mesh material={mats.pants} position-y={-0.09}>
                  <capsuleGeometry args={[0.05, 0.12, 4, 10]} />
                </mesh>
                <mesh material={mats.shoe} position={[0, -0.2, 0.03]} scale={[1, 0.7, 1.45]}>
                  <sphereGeometry args={[0.058, 12, 10]} />
                </mesh>
              </group>
            </group>
          ))}
        </group>
  );
}
