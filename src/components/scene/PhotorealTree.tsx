import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { TREE_DIMS } from '../../data/ornamentConfig';
import { GiftHotspot } from '../../types/holiday';
import { createTwinkleMaterial } from '../../shaders/twinkleShader';
import { soundEngine } from '../../utils/soundEngine';

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Builds a TRUE 3D BOTANICAL NORDMANN FIR SHOOT geometry (zero alpha cards, zero flat planes!).
 * Consists of a tapered woody central twig + 28 individual 3D tapered evergreen pine needles
 * arranged in a real conifer bottle-brush phyllotaxis spiral (137.5° golden angle) curving
 * naturally forward toward the shoot tip. Vertex colors encode subtle dark-base to fresh-tip shading.
 */
function createBotanicalFirShootGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];

  const shootLen = 0.42;
  const NEEDLES = 28;
  const GOLDEN_ANGLE = 2.39996323;

  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const v3 = new THREE.Vector3();
  const nTmp = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const euler = new THREE.Euler();

  function pushTri(
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    cA: [number, number, number],
    cB: [number, number, number],
    cC: [number, number, number]
  ) {
    e1.subVectors(b, a);
    e2.subVectors(c, a);
    nTmp.crossVectors(e1, e2).normalize();
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    normals.push(nTmp.x, nTmp.y, nTmp.z, nTmp.x, nTmp.y, nTmp.z, nTmp.x, nTmp.y, nTmp.z);
    colors.push(...cA, ...cB, ...cC);
  }

  // 1. Subtle 3-sided tapered woody twig spine along +Y (0 -> shootLen)
  const rBase = 0.008;
  const rTip = 0.0025;
  const barkC: [number, number, number] = [0.36, 0.24, 0.14];
  for (let s = 0; s < 3; s++) {
    const a0 = (s / 3) * Math.PI * 2;
    const a1 = ((s + 1) / 3) * Math.PI * 2;
    v0.set(Math.cos(a0) * rBase, 0, Math.sin(a0) * rBase);
    v1.set(Math.cos(a1) * rBase, 0, Math.sin(a1) * rBase);
    v2.set(Math.cos(a1) * rTip, shootLen, Math.sin(a1) * rTip);
    v3.set(Math.cos(a0) * rTip, shootLen, Math.sin(a0) * rTip);
    pushTri(v0, v1, v2, barkC, barkC, barkC);
    pushTri(v0, v2, v3, barkC, barkC, barkC);
  }

  // 2. 28 Individual 3D Tapered Pine Needles arranged in natural fir phyllotaxis
  for (let i = 0; i < NEEDLES; i++) {
    const t = i / (NEEDLES - 1); // 0 at base, 1 at shoot tip
    const y = t * shootLen * 0.96;

    // Real Nordmann fir needles fan slightly wider horizontally than vertically
    const az = i * GOLDEN_ANGLE;
    // Needles angle forward more tightly near the tip
    const pitch = THREE.MathUtils.lerp(1.02, 0.36, t);
    const nLen = (0.115 + Math.sin(t * Math.PI * 0.85) * 0.048) * (1 - t * 0.28);
    const halfW = 0.0115 * (1 - t * 0.2);

    // Local needle in +Y, then orient outward by pitch & azimuth
    euler.set(pitch, az, 0, 'YXZ');
    q.setFromEuler(euler);

    // Sculpted V-ridge 3D needle (2 angled faces meeting at a central waxy rib -> catches light from every angle!)
    v0.set(-halfW, 0, 0).applyQuaternion(q);
    v1.set(halfW, 0, 0).applyQuaternion(q);
    v2.set(0, nLen * 0.42, halfW * 0.45).applyQuaternion(q);
    v3.set(0, nLen, -0.008).applyQuaternion(q);

    v0.y += y;
    v1.y += y;
    v2.y += y;
    v3.y += y;

    // Rich botanical shading: darker deep-green base -> vibrant pine mid -> crisp slightly lighter tip
    const baseShade = 0.62 + t * 0.14;
    const midShade = 0.82 + t * 0.14;
    const tipShade = 1.0 + t * 0.12;
    const cBase: [number, number, number] = [baseShade * 0.72, baseShade, baseShade * 0.78];
    const cMid: [number, number, number] = [midShade * 0.78, midShade, midShade * 0.82];
    const cTip: [number, number, number] = [tipShade * 0.84, tipShade, tipShade * 0.86];

    pushTri(v0, v2, v3, cBase, cMid, cTip);
    pushTri(v2, v1, v3, cMid, cBase, cTip);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}

/**
 * Builds a sculptural 3D Moravian / Bethlehem 12-point Starburst Topper geometry.
 */
function createMoravianStarGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];

  // 6 primary axis spikes + 8 diagonal spikes for an original luxury designer topper
  const spikes: Array<{ dir: THREE.Vector3; len: number; base: number }> = [
    { dir: new THREE.Vector3(0, 1, 0), len: 0.36, base: 0.068 },
    { dir: new THREE.Vector3(0, -1, 0), len: 0.28, base: 0.064 },
    { dir: new THREE.Vector3(1, 0, 0), len: 0.31, base: 0.064 },
    { dir: new THREE.Vector3(-1, 0, 0), len: 0.31, base: 0.064 },
    { dir: new THREE.Vector3(0, 0, 1), len: 0.26, base: 0.06 },
    { dir: new THREE.Vector3(0, 0, -1), len: 0.26, base: 0.06 },
  ];

  // Add 8 diagonal crystalline rays
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        spikes.push({
          dir: new THREE.Vector3(sx, sy, sz).normalize(),
          len: 0.22,
          base: 0.042,
        });
      }
    }
  }

  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();
  const nTmp = new THREE.Vector3();

  for (const sp of spikes) {
    q.setFromUnitVectors(up, sp.dir);
    const tip = sp.dir.clone().multiplyScalar(sp.len);
    const ring: THREE.Vector3[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const v = new THREE.Vector3(Math.cos(a) * sp.base, 0.03, Math.sin(a) * sp.base).applyQuaternion(q);
      ring.push(v);
    }
    for (let i = 0; i < 4; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % 4];
      nTmp.subVectors(b, a).cross(new THREE.Vector3().subVectors(tip, a)).normalize();
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z, tip.x, tip.y, tip.z);
      normals.push(nTmp.x, nTmp.y, nTmp.z, nTmp.x, nTmp.y, nTmp.z, nTmp.x, nTmp.y, nTmp.z);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}

/**
 * Builds a REAL sculpted, organically gnarled 3D pine tree trunk geometry
 * (tapered cylinder with natural slight S-curve, flared root base, and bumpy bark ridges).
 */
function createOrganicTrunkGeometry(height: number): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.032, 0.21, height, 20, 28);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const hNorm = (y + height * 0.5) / height; // 0 = base, 1 = top
    const angle = Math.atan2(z, x);

    // Subtle organic trunk sway + bark ridge bumps + natural root flare near bottom
    const flare = hNorm < 0.14 ? 1 + Math.pow(1 - hNorm / 0.14, 2) * 0.34 : 1;
    const ridge = 1 + Math.sin(angle * 7 + y * 2.2) * 0.055 + Math.cos(angle * 11 - y * 3.5) * 0.035;
    const bendX = Math.sin(hNorm * Math.PI * 1.4) * 0.038 * (1 - hNorm * 0.5);
    const bendZ = Math.cos(hNorm * Math.PI * 1.1) * 0.025 * (1 - hNorm * 0.5);

    pos.setXYZ(i, x * flare * ridge + bendX, y, z * flare * ridge + bendZ);
  }
  geo.computeVertexNormals();
  return geo;
}

function createBarkTextures() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#332014';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#606060';
  bCtx.fillRect(0, 0, 512, 512);

  const rand = mulberry32(9911);
  for (let i = 0; i < 950; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const w = 3 + rand() * 11;
    const h = 18 + rand() * 72;
    const v = Math.floor(22 + rand() * 38);
    ctx.fillStyle = `rgb(${v + 20}, ${v + 6}, ${v - 4})`;
    ctx.fillRect(x, y, w, h);

    const bv = Math.floor(80 + rand() * 145);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, w, h);
  }
  // Deep dark bark fissures
  ctx.strokeStyle = 'rgba(14, 7, 3, 0.72)';
  bCtx.strokeStyle = '#141414';
  for (let i = 0; i < 90; i++) {
    ctx.lineWidth = 1.5 + rand() * 2.5;
    bCtx.lineWidth = ctx.lineWidth;
    let x = rand() * 512;
    ctx.beginPath();
    bCtx.beginPath();
    ctx.moveTo(x, 0);
    bCtx.moveTo(x, 0);
    for (let y = 0; y <= 512; y += 32) {
      x += (rand() - 0.5) * 10;
      ctx.lineTo(x, y);
      bCtx.lineTo(x, y);
    }
    ctx.stroke();
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 5);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 5);

  return { map, bumpMap };
}

function addLimbMatrix(list: THREE.Matrix4[], p1: THREE.Vector3, p2: THREE.Vector3, radius: number) {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  if (len < 0.001) return;
  const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  list.push(new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(radius, len, radius)));
}

export type LightingTheme = 'warm' | 'frost' | 'party';

interface PhotorealTreeProps {
  isMobile: boolean;
  shakeSignal: number;
  lightingTheme?: LightingTheme;
  onTreeShake: () => void;
  onSelectGift?: (gift: GiftHotspot, worldPos: THREE.Vector3) => void;
}

export const PhotorealTree: React.FC<PhotorealTreeProps> = ({
  isMobile,
  shakeSignal,
  lightingTheme = 'warm',
  onTreeShake,
  onSelectGift,
}) => {
  const { treePosition, treeHeight, baseY, maxRadius } = TREE_DIMS;

  const canopyRef = useRef<THREE.Group>(null);
  const starGroupRef = useRef<THREE.Group>(null);
  const shootsRef = useRef<THREE.InstancedMesh>(null);
  const limbsRef = useRef<THREE.InstancedMesh>(null);
  const bulbsRef = useRef<THREE.InstancedMesh>(null);
  const beadsRef = useRef<THREE.InstancedMesh>(null);
  const conesRef = useRef<THREE.InstancedMesh>(null);
  const shakeDustRef = useRef<THREE.Points>(null);

  // Spring physics state for tactile tree shake, star spin & gift hops
  const shakeVelRef = useRef({ x: 0, z: 0 });
  const shakeRotRef = useRef({ x: 0, z: 0 });
  const starSpinVelRef = useRef(0);
  const pointerDownPos = useRef<{ x: number; y: number } | null>(null);
  const [bouncingGift, setBouncingGift] = useState<number | null>(null);
  const [hoveredGift, setHoveredGift] = useState<number | null>(null);

  const { map: barkTex, bumpMap: barkBump } = useMemo(() => createBarkTextures(), []);
  const trunkGeo = useMemo(() => createOrganicTrunkGeometry(treeHeight + 0.1), [treeHeight]);
  const shootGeo = useMemo(() => createBotanicalFirShootGeometry(), []);
  const starGeo = useMemo(() => createMoravianStarGeometry(), []);
  const twinkleMat = useMemo(() => createTwinkleMaterial(), []);

  // Falling sparkle/needle dust particles triggered when the tree is shaken!
  const shakeDust = useMemo(() => {
    const count = 90;
    const pos = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    const life = new Float32Array(count);
    for (let i = 0; i < count; i++) pos[i * 3 + 1] = -99;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return { geo, pos, vel, life, count };
  }, []);

  const triggerShakePhysics = () => {
    shakeVelRef.current.x = (Math.random() > 0.5 ? 1 : -1) * 0.42;
    shakeVelRef.current.z = (Math.random() > 0.5 ? 1 : -1) * 0.48;
    soundEngine.playTreeRustle(1.0);

    // Spawn falling shimmer sparkles from the shaken boughs
    for (let i = 0; i < shakeDust.count; i++) {
      const a = Math.random() * Math.PI * 2;
      const h = baseY + 0.4 + Math.random() * (treeHeight - baseY - 0.5);
      const r = (1 - (h - baseY) / (treeHeight - baseY)) * maxRadius * (0.4 + Math.random() * 0.65);
      shakeDust.pos[i * 3] = Math.cos(a) * r;
      shakeDust.pos[i * 3 + 1] = h;
      shakeDust.pos[i * 3 + 2] = Math.sin(a) * r;
      shakeDust.vel[i * 3] = (Math.random() - 0.5) * 0.4;
      shakeDust.vel[i * 3 + 1] = -0.35 - Math.random() * 0.55;
      shakeDust.vel[i * 3 + 2] = (Math.random() - 0.5) * 0.4;
      shakeDust.life[i] = 1.1 + Math.random() * 1.1;
    }
    shakeDust.geo.attributes.position.needsUpdate = true;
  };

  // Trigger shake when HUD button or phone shake increments shakeSignal
  const lastShakeSigRef = useRef(0);
  useEffect(() => {
    if (shakeSignal !== lastShakeSigRef.current) {
      lastShakeSigRef.current = shakeSignal;
      triggerShakePhysics();
    }
  }, [shakeSignal]);

  const treeData = useMemo(() => {
    const rand = mulberry32(20270101);
    const limbMatrices: THREE.Matrix4[] = [];
    const shootMatrices: THREE.Matrix4[] = [];
    const shootColors: THREE.Color[] = [];
    const coneMatrices: THREE.Matrix4[] = [];

    const dummy = new THREE.Object3D();
    const up = new THREE.Vector3(0, 1, 0);
    const dir = new THREE.Vector3();
    const col = new THREE.Color();

    // Rich botanical Nordmann Fir color spectrum (deep shadowed inner spruce -> vibrant lush pine -> silvery-emerald tips)
    const colDeep = new THREE.Color('#0c2617');
    const colMid = new THREE.Color('#184829');
    const colLush = new THREE.Color('#255f35');
    const colTip = new THREE.Color('#347444');

    const WHORLS = 16;
    const densityMult = isMobile ? 0.78 : 1.0;

    for (let w = 0; w < WHORLS; w++) {
      const f = w / (WHORLS - 1); // 0 = bottom, 1 = crown
      const yBase = baseY + f * (treeHeight - baseY - 0.18);

      // Authentic Nordmann Fir silhouette: full sweeping lower skirt, subtle organic undulation, graceful pointed spire
      const silhouette = Math.pow(1 - f, 0.85) * (1 + Math.sin(f * Math.PI * 3.0) * 0.035);
      const whorlRadius = Math.max(0.22, maxRadius * silhouette);

      // Plenty of primary boughs per tier so there are ZERO bald gaps
      const primaryCount = Math.max(6, Math.round((8 + (1 - f) * 12) * densityMult));
      const whorlOffset = w * 1.19 + rand() * 0.25;

      for (let b = 0; b < primaryCount; b++) {
        const az = whorlOffset + (b / primaryCount) * Math.PI * 2 + (rand() - 0.5) * 0.18;
        // Organic irregularity so the silhouette looks genuinely natural, never a machined cone!
        const bLen = whorlRadius * (0.86 + rand() * 0.26);

        // Lower branches gracefully arch down then sweep UPWARD at the feathery tip; upper branches lift upward
        const midDroop = THREE.MathUtils.lerp(-0.24, 0.24, f) + (rand() - 0.5) * 0.06;
        const tipLift = THREE.MathUtils.lerp(0.14, 0.42, f);

        const p0 = new THREE.Vector3(Math.cos(az) * 0.06, yBase + (rand() - 0.5) * 0.06, Math.sin(az) * 0.06);
        const p1 = new THREE.Vector3(
          p0.x + Math.cos(az) * bLen * 0.58,
          p0.y + Math.sin(midDroop) * bLen * 0.58,
          p0.z + Math.sin(az) * bLen * 0.58
        );
        const p2 = new THREE.Vector3(
          p0.x + Math.cos(az) * bLen,
          p1.y + Math.sin(tipLift) * bLen * 0.42,
          p0.z + Math.sin(az) * bLen
        );

        addLimbMatrix(limbMatrices, p0, p1, 0.024 * (1 - f * 0.55));
        addLimbMatrix(limbMatrices, p1, p2, 0.013 * (1 - f * 0.5));

        // 1. Place properly oriented 3D botanical fir shoots starting RIGHT NEAR THE TRUNK (u=0.08 -> 0.96)
        //    so looking inside the tree shows lush real dark-spruce inner shoots & woody limbs (ZERO fake cone!)
        const pairs = Math.max(4, Math.round((4.2 + bLen * 4.6) * densityMult));
        for (let s = 0; s < pairs; s++) {
          const u = 0.08 + (s / pairs) * 0.88;
          const origin = new THREE.Vector3().lerpVectors(
            u < 0.55 ? p0 : p1,
            u < 0.55 ? p1 : p2,
            u < 0.55 ? u / 0.55 : (u - 0.55) / 0.45
          );

          for (const side of [-1, 1]) {
            // Fan horizontally at natural 35°–52° angle from the main branch — NEVER random chaos!
            const fanAngle = az + side * (0.62 + (1 - u) * 0.28 + (rand() - 0.5) * 0.12);
            const pitchY = THREE.MathUtils.lerp(-0.08, 0.26, u) + (rand() - 0.5) * 0.08;

            dir.set(Math.cos(fanAngle), pitchY, Math.sin(fanAngle)).normalize();
            dummy.position.copy(origin);
            dummy.quaternion.setFromUnitVectors(up, dir);
            dummy.rotateY(rand() * 0.6); // Slight natural twist around stem axis only

            const sc = (0.76 + (1 - u) * 0.42 + rand() * 0.18) * (1 - f * 0.34);
            dummy.scale.set(sc * 1.15, sc * 1.25, sc * 1.15);
            dummy.updateMatrix();
            shootMatrices.push(dummy.matrix.clone());

            col.copy(colDeep).lerp(colMid, u).lerp(colLush, u * u);
            if (u > 0.75) col.lerp(colTip, (u - 0.75) * 2.2);
            col.offsetHSL((rand() - 0.5) * 0.018, (rand() - 0.5) * 0.05, (rand() - 0.5) * 0.03);
            shootColors.push(col.clone());
          }
        }

        // 2. Feathered 3-shoot rosette at the upturned outer tip of every bough!
        const tipDir = new THREE.Vector3().subVectors(p2, p1).normalize();
        for (const offset of [-0.45, 0, 0.45]) {
          const tipAz = az + offset;
          dir.set(Math.cos(tipAz), tipDir.y + 0.14, Math.sin(tipAz)).normalize();
          dummy.position.copy(p2).addScaledVector(tipDir, -0.06);
          dummy.quaternion.setFromUnitVectors(up, dir);
          const sc = (0.78 + rand() * 0.22) * (1 - f * 0.32);
          dummy.scale.set(sc * 1.1, sc * 1.15, sc * 1.1);
          dummy.updateMatrix();
          shootMatrices.push(dummy.matrix.clone());
          shootColors.push(colLush.clone().lerp(colTip, 0.45 + rand() * 0.3));
        }

        // 3. Occasional natural rustic pinecone tucked onto outer upper boughs
        if (b % 4 === 0 && w >= 2 && w <= 12 && rand() > 0.35) {
          dummy.position.copy(p1).lerp(p2, 0.68);
          dummy.position.y -= 0.05;
          dummy.rotation.set(0.25, az, (rand() - 0.5) * 0.2);
          dummy.scale.set(1, 1.35, 1);
          dummy.updateMatrix();
          coneMatrices.push(dummy.matrix.clone());
        }
      }
    }

    // Lush crown spire shoots gracefully framing the Moravian Star topper
    for (let c = 0; c < 28; c++) {
      const a = (c / 28) * Math.PI * 2;
      const h = treeHeight - 0.52 + (c / 28) * 0.42;
      const r = Math.max(0.02, (treeHeight - 0.04 - h) * 0.32);
      dir.set(Math.cos(a) * 0.45, 0.9, Math.sin(a) * 0.45).normalize();
      dummy.position.set(Math.cos(a) * r, h, Math.sin(a) * r);
      dummy.quaternion.setFromUnitVectors(up, dir);
      dummy.scale.setScalar(0.56 + rand() * 0.2);
      dummy.updateMatrix();
      shootMatrices.push(dummy.matrix.clone());
      shootColors.push(colLush.clone().lerp(colTip, 0.4));
    }

    // 400 Warm Incandescent Micro-LED Fairy Lights (nested deep inside + sparkling on outer tips)
    const BULB_COUNT = 400;
    const bulbMatrices: THREE.Matrix4[] = [];
    const bulbPhases = new Float32Array(BULB_COUNT);
    const bulbSpeeds = new Float32Array(BULB_COUNT);
    const bulbColors = new Float32Array(BULB_COUNT * 3);
    const palette = [new THREE.Color('#ffd38a'), new THREE.Color('#ffaa42'), new THREE.Color('#ffe8be')];

    for (let i = 0; i < BULB_COUNT; i++) {
      const f = i / BULB_COUNT;
      const y = baseY + 0.12 + f * (treeHeight - baseY - 0.34);
      const angle = f * Math.PI * 2 * 13.0;
      const profile = Math.pow(1 - f, 0.85);
      const depth = (i % 3 === 0 ? 0.78 : 1.02) + Math.sin(i * 1.9) * 0.07;
      const r = maxRadius * profile * depth + 0.08;
      const sag = Math.sin(i * 0.65) * 0.045;

      dummy.position.set(Math.cos(angle) * r, y + sag, Math.sin(angle) * r);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      bulbMatrices.push(dummy.matrix.clone());

      bulbPhases[i] = rand() * Math.PI * 2;
      bulbSpeeds[i] = 0.9 + rand() * 1.7;
      const bc = palette[i % palette.length];
      bulbColors[i * 3] = bc.r;
      bulbColors[i * 3 + 1] = bc.g;
      bulbColors[i * 3 + 2] = bc.b;
    }

    // Catenary-draped champagne-gold pearl bead garland
    const BEAD_COUNT = 280;
    const beadMatrices: THREE.Matrix4[] = [];
    for (let i = 0; i < BEAD_COUNT; i++) {
      const f = 0.06 + (i / BEAD_COUNT) * 0.84;
      const angle = f * Math.PI * 2 * 6.5;
      const profile = Math.pow(1 - f, 0.85);
      const r = maxRadius * profile * 1.06 + 0.1;
      const catenary = -Math.abs(Math.sin(angle * 3.5)) * 0.15;
      const y = baseY + 0.24 + f * (treeHeight - baseY - 0.56) + catenary;
      dummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      beadMatrices.push(dummy.matrix.clone());
    }

    // 12 Luxury Wrapped Gift Boxes prominently nestled on the cream bouclé rug
    const giftStyles = [
      { box: '#7a1924', rib: '#dfc074' },
      { box: '#1b3d2e', rib: '#ece0c8' },
      { box: '#dfd6c5', rib: '#7a1924' },
      { box: '#1f2d42', rib: '#e0c488' },
      { box: '#6e4934', rib: '#f2e6cf' },
    ];
    const gifts = Array.from({ length: 12 }, (_, g) => {
      const a = (g / 12) * Math.PI * 2 + (rand() - 0.5) * 0.22;
      const dist = 1.65 + (g % 2) * 0.4 + rand() * 0.26;
      return {
        pos: [Math.cos(a) * dist, 0.025, Math.sin(a) * dist] as [number, number, number],
        rotY: rand() * Math.PI * 2,
        w: 0.4 + rand() * 0.3,
        h: 0.28 + rand() * 0.32,
        d: 0.38 + rand() * 0.3,
        ...giftStyles[g % giftStyles.length],
      };
    });

    return {
      limbMatrices,
      shootMatrices,
      shootColors,
      coneMatrices,
      bulbMatrices,
      bulbPhases,
      bulbSpeeds,
      bulbColors,
      beadMatrices,
      gifts,
    };
  }, [isMobile, baseY, treeHeight, maxRadius]);

  useEffect(() => {
    if (limbsRef.current) {
      treeData.limbMatrices.forEach((m, i) => limbsRef.current!.setMatrixAt(i, m));
      limbsRef.current.instanceMatrix.needsUpdate = true;
    }
    if (shootsRef.current) {
      treeData.shootMatrices.forEach((m, i) => {
        shootsRef.current!.setMatrixAt(i, m);
        shootsRef.current!.setColorAt(i, treeData.shootColors[i]);
      });
      shootsRef.current.instanceMatrix.needsUpdate = true;
      if (shootsRef.current.instanceColor) shootsRef.current.instanceColor.needsUpdate = true;
    }
    if (conesRef.current) {
      treeData.coneMatrices.forEach((m, i) => conesRef.current!.setMatrixAt(i, m));
      conesRef.current.instanceMatrix.needsUpdate = true;
    }
    if (bulbsRef.current) {
      treeData.bulbMatrices.forEach((m, i) => bulbsRef.current!.setMatrixAt(i, m));
      bulbsRef.current.instanceMatrix.needsUpdate = true;
      const geo = bulbsRef.current.geometry;
      geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(treeData.bulbPhases, 1));
      geo.setAttribute('aSpeed', new THREE.InstancedBufferAttribute(treeData.bulbSpeeds, 1));
      geo.setAttribute('aBulbColor', new THREE.InstancedBufferAttribute(treeData.bulbColors, 3));
    }
    if (beadsRef.current) {
      treeData.beadMatrices.forEach((m, i) => beadsRef.current!.setMatrixAt(i, m));
      beadsRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [treeData]);

  // Dynamically update 400 fairy light bulb colors when user switches Lighting Theme!
  useEffect(() => {
    if (!bulbsRef.current) return;
    const themePalettes: Record<LightingTheme, THREE.Color[]> = {
      warm: [new THREE.Color('#ffd38a'), new THREE.Color('#ffaa42'), new THREE.Color('#ffe8be')],
      frost: [new THREE.Color('#d8f0ff'), new THREE.Color('#8ecaff'), new THREE.Color('#ffffff')],
      party: [
        new THREE.Color('#ff3b5c'),
        new THREE.Color('#ffd454'),
        new THREE.Color('#2de38b'),
        new THREE.Color('#5ec2ff'),
      ],
    };
    const pal = themePalettes[lightingTheme];
    const count = treeData.bulbMatrices.length;
    const cols = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const c = pal[i % pal.length];
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }
    bulbsRef.current.geometry.setAttribute('aBulbColor', new THREE.InstancedBufferAttribute(cols, 3));
  }, [lightingTheme, treeData.bulbMatrices.length]);

  useEffect(() => {
    return () => {
      barkTex.dispose();
      barkBump.dispose();
      trunkGeo.dispose();
      shootGeo.dispose();
      starGeo.dispose();
      twinkleMat.dispose();
      shakeDust.geo.dispose();
    };
  }, [barkTex, barkBump, trunkGeo, shootGeo, starGeo, twinkleMat, shakeDust]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    twinkleMat.uniforms.uTime.value = clock.getElapsedTime();

    // Spring-damped physical tree shake wobble!
    const k = 120; // spring stiffness
    const damp = 7.5; // damping
    shakeVelRef.current.x += (-k * shakeRotRef.current.x - damp * shakeVelRef.current.x) * dt;
    shakeVelRef.current.z += (-k * shakeRotRef.current.z - damp * shakeVelRef.current.z) * dt;
    shakeRotRef.current.x += shakeVelRef.current.x * dt;
    shakeRotRef.current.z += shakeVelRef.current.z * dt;

    if (canopyRef.current) {
      canopyRef.current.rotation.x = shakeRotRef.current.x;
      canopyRef.current.rotation.z = shakeRotRef.current.z;
    }

    // Star topper joyful spin decay when tapped
    if (starGroupRef.current && starSpinVelRef.current > 0.001) {
      starGroupRef.current.rotation.y += starSpinVelRef.current * dt;
      starSpinVelRef.current *= Math.pow(0.18, dt);
    }

    // Animate falling shake sparkles
    if (shakeDustRef.current) {
      let active = false;
      const arr = shakeDust.geo.attributes.position.array as Float32Array;
      for (let i = 0; i < shakeDust.count; i++) {
        if (shakeDust.life[i] > 0) {
          active = true;
          shakeDust.life[i] -= dt;
          const i3 = i * 3;
          arr[i3] += shakeDust.vel[i3] * dt;
          arr[i3 + 1] += shakeDust.vel[i3 + 1] * dt;
          arr[i3 + 2] += shakeDust.vel[i3 + 2] * dt;
          if (shakeDust.life[i] <= 0 || arr[i3 + 1] < 0.05) {
            arr[i3 + 1] = -99;
          }
        }
      }
      if (active) shakeDust.geo.attributes.position.needsUpdate = true;
    }
  });

  const handleBranchPointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    pointerDownPos.current = { x: e.clientX, y: e.clientY };
  };

  const handleBranchPointerUp = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (!pointerDownPos.current) return;
    const dist = Math.hypot(e.clientX - pointerDownPos.current.x, e.clientY - pointerDownPos.current.y);
    pointerDownPos.current = null;
    if (dist < 8) {
      onTreeShake();
    }
  };

  return (
    <group position={treePosition}>
      {/* Shakeable Tree Canopy Group (pivots naturally from the base of the trunk!) */}
      <group ref={canopyRef}>
        {/* REAL Sculpted, Bumpy, Organically Tapered Pine Trunk (ZERO fake inner cone!) */}
        <mesh
          geometry={trunkGeo}
          position={[0, (treeHeight + 0.1) * 0.5, 0]}
          castShadow
          receiveShadow
          onPointerDown={handleBranchPointerDown}
          onPointerUp={handleBranchPointerUp}
        >
          <meshStandardMaterial
            map={barkTex}
            bumpMap={barkBump}
            bumpScale={0.04}
            color="#66452e"
            roughness={0.94}
          />
        </mesh>

        {/* Strictly Invisible Shadow-Caster Proxy (colorWrite=false -> 100% invisible inside tree, fast soft floor shadow!) */}
        <mesh position={[0, baseY + (treeHeight - baseY) * 0.44, 0]} castShadow>
          <coneGeometry args={[maxRadius * 0.72, (treeHeight - baseY) * 0.84, 14]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>

        {/* Hierarchical Curved Woody Branches (real limbs growing straight out of the bark trunk!) */}
        <instancedMesh
          ref={limbsRef}
          args={[undefined, undefined, treeData.limbMatrices.length]}
          frustumCulled={false}
          onPointerDown={handleBranchPointerDown}
          onPointerUp={handleBranchPointerUp}
        >
          <cylinderGeometry args={[0.6, 1.0, 1.0, 6]} />
          <meshStandardMaterial map={barkTex} color="#523622" roughness={0.92} />
        </instancedMesh>

        {/* 100,000+ REAL SOLID 3D INDIVIDUAL PINE NEEDLES (frustumCulled=false prevents needles from disappearing on rotation!) */}
        <instancedMesh
          ref={shootsRef}
          args={[shootGeo, undefined, treeData.shootMatrices.length]}
          frustumCulled={false}
          receiveShadow
          onPointerDown={handleBranchPointerDown}
          onPointerUp={handleBranchPointerUp}
        >
          <meshStandardMaterial
            vertexColors
            roughness={0.54}
            metalness={0.06}
            envMapIntensity={1.05}
            side={THREE.DoubleSide}
          />
        </instancedMesh>

        {/* Natural Forest Pinecones Tucked on Outer Boughs */}
        <instancedMesh
          ref={conesRef}
          args={[undefined, undefined, treeData.coneMatrices.length]}
          frustumCulled={false}
        >
          <dodecahedronGeometry args={[0.052, 0]} />
          <meshStandardMaterial color="#593620" roughness={0.86} metalness={0.04} />
        </instancedMesh>

        {/* 400 GLSL Twinkling Warm Incandescent Micro-LED Fairy Lights */}
        <instancedMesh
          ref={bulbsRef}
          args={[undefined, twinkleMat, treeData.bulbMatrices.length]}
          frustumCulled={false}
        >
          <sphereGeometry args={[0.029, 8, 8]} />
        </instancedMesh>

        {/* Catenary-Draped Champagne-Gold Beaded Garland */}
        <instancedMesh
          ref={beadsRef}
          args={[undefined, undefined, treeData.beadMatrices.length]}
          frustumCulled={false}
        >
          <sphereGeometry args={[0.021, 8, 8]} />
          <meshStandardMaterial
            color="#f0cf7b"
            emissive="#c99636"
            emissiveIntensity={0.22}
            roughness={0.18}
            metalness={0.94}
          />
        </instancedMesh>

        {/* Festive Ruby-Velvet Holiday Bows Tucked Gracefully Onto Outer Boughs */}
        {Array.from({ length: 14 }, (_, idx) => {
          const f = 0.14 + (idx / 13) * 0.68;
          const a = idx * 2.15 + 0.9;
          const r = maxRadius * Math.pow(1 - f, 0.85) * 1.04 + 0.09;
          const y = baseY + 0.3 + f * (treeHeight - baseY - 0.7);
          return (
            <group
              key={idx}
              position={[Math.cos(a) * r, y, Math.sin(a) * r]}
              rotation={[0, -a + Math.PI / 2, 0]}
            >
              <mesh position={[-0.048, 0, 0]} rotation={[0, 0, 0.35]}>
                <torusGeometry args={[0.044, 0.015, 8, 16]} />
                <meshStandardMaterial color="#a81624" roughness={0.55} />
              </mesh>
              <mesh position={[0.048, 0, 0]} rotation={[0, 0, -0.35]}>
                <torusGeometry args={[0.044, 0.015, 8, 16]} />
                <meshStandardMaterial color="#a81624" roughness={0.55} />
              </mesh>
              <mesh>
                <sphereGeometry args={[0.02, 10, 10]} />
                <meshStandardMaterial color="#e6c36c" roughness={0.25} metalness={0.85} />
              </mesh>
            </group>
          );
        })}

        {/* Interactive Sculpted 3D Moravian Starburst Topper (Tap for spin + magical celesta chime!) */}
        <group
          ref={starGroupRef}
          position={[0, treeHeight + 0.34, 0]}
          onClick={(e) => {
            e.stopPropagation();
            starSpinVelRef.current = 11.5;
            soundEngine.playCrystalChime();
          }}
        >
          <mesh geometry={starGeo}>
            <meshStandardMaterial
              color="#f5d47e"
              emissive="#ffbd4a"
              emissiveIntensity={1.45}
              roughness={0.18}
              metalness={0.94}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0, -0.25, 0]}>
            <cylinderGeometry args={[0.02, 0.036, 0.16, 12]} />
            <meshStandardMaterial color="#dfc072" roughness={0.22} metalness={0.94} />
          </mesh>
          <pointLight color="#ffd180" intensity={3.4} distance={6.5} decay={1.8} />
        </group>
      </group>

      {/* Shaken Falling Sparkles */}
      <points ref={shakeDustRef} geometry={shakeDust.geo}>
        <pointsMaterial
          color="#ffe8b0"
          size={0.065}
          transparent
          opacity={0.88}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>

      {/* Woven Tree Collar at Base */}
      <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.42, 0.58, 0.5, 28]} />
        <meshStandardMaterial map={barkTex} color="#8a6544" roughness={0.88} />
      </mesh>

      {/* 12 Interactive Wrapped Gift Boxes — EVERY SINGLE ONE opens the Tanki Online Case Opening! */}
      {treeData.gifts.map((g, idx) => {
        const isHopping = bouncingGift === idx;
        const isHovered = hoveredGift === idx;
        return (
          <group
            key={idx}
            position={[g.pos[0], g.pos[1] + (isHopping ? 0.14 : isHovered ? 0.07 : 0), g.pos[2]]}
            rotation={[0, g.rotY + (isHopping ? 0.22 : 0), isHopping ? 0.08 : 0]}
            scale={isHovered ? 1.07 : 1}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredGift(idx);
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              setHoveredGift((cur) => (cur === idx ? null : cur));
              document.body.style.cursor = 'auto';
            }}
            onClick={(e) => {
              e.stopPropagation();
              soundEngine.playGiftCrinkle();
              setBouncingGift(idx);
              window.setTimeout(() => setBouncingGift((cur) => (cur === idx ? null : cur)), 260);
              if (onSelectGift) {
                const wp = new THREE.Vector3(
                  treePosition[0] + g.pos[0],
                  treePosition[1] + g.pos[1] + g.h * 0.5,
                  treePosition[2] + g.pos[2]
                );
                onSelectGift(
                  {
                    id: `tree-gift-${idx + 1}`,
                    label: `საჩუქარი #${idx + 1}`,
                    x: 50,
                    y: 85,
                    width: 8,
                    height: 8,
                    boxColor: g.box,
                    ribbonColor: g.rib,
                  },
                  wp
                );
              }
            }}
          >
            <mesh position={[0, g.h * 0.5, 0]} castShadow receiveShadow>
              <boxGeometry args={[g.w, g.h, g.d]} />
              <meshStandardMaterial
                color={g.box}
                roughness={0.52}
                metalness={0.14}
                emissive={isHovered ? '#ffbe55' : '#000000'}
                emissiveIntensity={isHovered ? 0.28 : 0}
              />
            </mesh>
            <mesh position={[0, g.h * 0.5, 0]}>
              <boxGeometry args={[g.w + 0.01, g.h + 0.01, 0.045]} />
              <meshStandardMaterial color={g.rib} roughness={0.26} metalness={0.58} />
            </mesh>
            <mesh position={[0, g.h * 0.5, 0]}>
              <boxGeometry args={[0.045, g.h + 0.01, g.d + 0.01]} />
              <meshStandardMaterial color={g.rib} roughness={0.26} metalness={0.58} />
            </mesh>
            <mesh position={[-0.04, g.h + 0.032, 0]} rotation={[0.25, 0.4, 0.5]}>
              <torusGeometry args={[0.046, 0.013, 8, 16]} />
              <meshStandardMaterial color={g.rib} roughness={0.26} metalness={0.58} />
            </mesh>
            <mesh position={[0.04, g.h + 0.032, 0]} rotation={[0.25, -0.4, -0.5]}>
              <torusGeometry args={[0.046, 0.013, 8, 16]} />
              <meshStandardMaterial color={g.rib} roughness={0.26} metalness={0.58} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};
