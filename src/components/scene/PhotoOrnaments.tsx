import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { PhotoOrnamentData, TREE_DIMS } from '../../data/ornamentConfig';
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
 * Artisan hand-painted blown-glass bauble texture (100% opaque in idle state).
 */
function createBaubleTexture(baseHex: string, accentHex: string, pattern: 0 | 1 | 2): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, baseHex);
  grad.addColorStop(0.55, baseHex);
  grad.addColorStop(1, '#120a0c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle blown-glass shimmer grain
  for (let i = 0; i < 480; i++) {
    ctx.fillStyle = `rgba(255,245,220,${0.03 + Math.random() * 0.07})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
  }

  ctx.strokeStyle = accentHex;
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.72;

  if (pattern === 0) {
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.43);
    ctx.lineTo(w, h * 0.43);
    ctx.moveTo(0, h * 0.57);
    ctx.lineTo(w, h * 0.57);
    ctx.stroke();
    for (let x = 16; x < w; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, h * 0.44);
      ctx.lineTo(x + 11, h * 0.5);
      ctx.lineTo(x, h * 0.56);
      ctx.lineTo(x - 11, h * 0.5);
      ctx.closePath();
      ctx.fill();
    }
  } else if (pattern === 1) {
    ctx.lineWidth = 4.5;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 8) {
        const y = h * (0.3 + k * 0.2) + Math.sin((x / w) * Math.PI * 6 + k * 1.4) * 15;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else {
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const cx = (i + 0.5) * (w / 8);
      const cy = h * 0.5 + (i % 2 === 0 ? -9 : 9);
      for (let r = 0; r < 6; r++) {
        const a = (r / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Loads the hidden friend photo into a crisp circular 1024x1024 portrait texture
 * with graceful fallback portrait if the photo is missing or slow to load.
 */
function usePortraitTexture(url: string, label: string) {
  const [loaded, setLoaded] = useState(false);

  const texture = useMemo(() => {
    const size = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    // Graceful warm fallback portrait while loading / if offline
    const bg = ctx.createRadialGradient(512, 460, 40, 512, 512, 512);
    bg.addColorStop(0, '#3a2a24');
    bg.addColorStop(1, '#140e0d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#efd292';
    ctx.font = '600 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, 512, 520);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;

    if (url) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const minSide = Math.min(img.naturalWidth, img.naturalHeight);
        const sx = (img.naturalWidth - minSide) * 0.5;
        const sy = Math.max(0, (img.naturalHeight - minSide) * 0.3);

        ctx.clearRect(0, 0, size, size);
        ctx.save();
        ctx.beginPath();
        ctx.arc(512, 512, 504, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        // Subtle warm edge vignette for 3D snow-globe depth inside the sphere
        const vig = ctx.createRadialGradient(512, 512, 370, 512, 512, 512);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(18,10,5,0.34)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, size, size);
        ctx.restore();

        tex.needsUpdate = true;
        queueMicrotask(() => setLoaded(true));
      };
      img.src = url;
    }

    return tex;
  }, [url, label]);

  useEffect(() => () => texture.dispose(), [texture]);
  return { texture, loaded };
}

interface SinglePhotoBaubleProps {
  data: PhotoOrnamentData;
  isSelected: boolean;
  shakeSignal: number;
  onSelect: (ornament: PhotoOrnamentData, worldPos: THREE.Vector3) => void;
}

const SinglePhotoBauble: React.FC<SinglePhotoBaubleProps> = ({
  data,
  isSelected,
  shakeSignal,
  onSelect,
}) => {
  const pivotRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const outerMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const crystalRef = useRef<THREE.Mesh>(null);
  const innerGroupRef = useRef<THREE.Group>(null);
  const photoMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const ringMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const bokehRef = useRef<THREE.Points>(null);

  const revealRef = useRef(0);
  const jingleBoostRef = useRef(0);
  const lastShakeRef = useRef(shakeSignal);
  const pointerDownPos = useRef<{ x: number; y: number } | null>(null);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (shakeSignal !== lastShakeRef.current) {
      lastShakeRef.current = shakeSignal;
      jingleBoostRef.current = 1.0;
    }
  }, [shakeSignal]);

  const baubleTex = useMemo(
    () => createBaubleTexture(data.baseColor, data.accentColor, data.pattern),
    [data.baseColor, data.accentColor, data.pattern]
  );
  useEffect(() => () => baubleTex.dispose(), [baubleTex]);

  const { texture: portraitTex } = usePortraitTexture(data.photoUrl, data.title);

  // Subtle golden micro-bokeh particles swirling INSIDE the crystal glass sphere when revealed
  const bokehGeo = useMemo(() => {
    const count = 32;
    const pos = new Float32Array(count * 3);
    const rand = mulberry32(data.id * 777);
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const r = data.radius * (0.45 + rand() * 0.42);
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = (rand() - 0.5) * data.radius * 1.4;
      pos[i * 3 + 2] = (rand() - 0.5) * data.radius * 0.65;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, [data.id, data.radius]);
  useEffect(() => () => bokehGeo.dispose(), [bokehGeo]);

  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered]);

  useFrame(({ clock, camera }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();
    const target = isSelected ? 1 : 0;
    revealRef.current += (target - revealRef.current) * 0.1;
    const p = revealRef.current;

    if (jingleBoostRef.current > 0) {
      jingleBoostRef.current = Math.max(0, jingleBoostRef.current - dt * 0.85);
    }
    const jingle = jingleBoostRef.current;

    if (pivotRef.current) {
      // Gently float outward when revealed so zero pine needles clip through the friend's face
      pivotRef.current.position.set(
        data.position[0] + data.outwardNormal[0] * (p * 0.22),
        data.position[1],
        data.position[2] + data.outwardNormal[2] * (p * 0.22)
      );
      const sway = (1 - p * 0.88) * (1 + jingle * 5.2);
      const speed = 1 + jingle * 3.8;
      pivotRef.current.rotation.z = Math.sin(t * 0.9 * speed + data.id * 1.1) * 0.032 * sway;
      pivotRef.current.rotation.x = Math.cos(t * 0.7 * speed + data.id * 1.3) * 0.02 * sway;
    }

    if (bodyRef.current) {
      const targetScale = isSelected ? 1.24 : hovered ? 1.08 : 1.0;
      bodyRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.12);
    }

    if (outerMatRef.current) {
      // Idle: 100% solid painted luxury glass (photo completely invisible!).
      // Revealed: dissolves into ultra-clear crystal shell.
      outerMatRef.current.opacity = 1 - p * 0.96;
      outerMatRef.current.depthWrite = p < 0.15;
    }

    const showInside = p > 0.02;
    if (crystalRef.current) crystalRef.current.visible = showInside;
    if (innerGroupRef.current) {
      innerGroupRef.current.visible = showInside;
      if (showInside) {
        // Always face the viewer dead-on inside the crystal sphere (guaranteed zero sideways tilt!)
        innerGroupRef.current.quaternion.copy(camera.quaternion);
      }
    }
    if (photoMatRef.current) {
      photoMatRef.current.opacity = THREE.MathUtils.smoothstep(p, 0.12, 0.84);
    }
    if (ringMatRef.current) {
      ringMatRef.current.opacity = THREE.MathUtils.smoothstep(p, 0.12, 0.84);
    }
    if (bokehRef.current) {
      bokehRef.current.visible = showInside;
      bokehRef.current.rotation.y = t * 0.55;
      (bokehRef.current.material as THREE.PointsMaterial).opacity = p * 0.78;
    }
  });

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    pointerDownPos.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (!pointerDownPos.current) return;
    const dist = Math.hypot(e.clientX - pointerDownPos.current.x, e.clientY - pointerDownPos.current.y);
    pointerDownPos.current = null;
    // Distinguish intentional tap from orbit drag (< 8px delta)
    if (dist < 8 && bodyRef.current) {
      soundEngine.playCrystalChime();
      const wp = new THREE.Vector3();
      bodyRef.current.getWorldPosition(wp);
      onSelect(data, wp);
    }
  };

  return (
    <group ref={pivotRef} position={data.position}>
      {/* Gold hanging wire */}
      <mesh position={[0, -0.065, 0]}>
        <cylinderGeometry args={[0.0024, 0.0024, 0.13, 6]} />
        <meshStandardMaterial color="#d8b96e" roughness={0.45} metalness={0.65} />
      </mesh>

      <group ref={bodyRef} position={[0, -(0.13 + data.radius), 0]}>
        {/* Sculpted Brass Crown Cap & Wire Loop */}
        <mesh position={[0, data.radius + 0.012, 0]}>
          <cylinderGeometry args={[0.028, 0.04, 0.04, 16]} />
          <meshStandardMaterial color="#e8c676" roughness={0.2} metalness={0.95} />
        </mesh>
        <mesh position={[0, data.radius + 0.04, 0]}>
          <torusGeometry args={[0.018, 0.004, 8, 16]} />
          <meshStandardMaterial color="#e8c676" roughness={0.2} metalness={0.95} />
        </mesh>

        {/* Outer Mirror-Smooth Luxury Blown-Glass Bauble (Pure PBR finish, zero pixelated texture lines!) */}
        <mesh
          renderOrder={2}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHovered(true);
          }}
          onPointerOut={() => setHovered(false)}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
        >
          <sphereGeometry args={[data.radius, 48, 48]} />
          <meshPhysicalMaterial
            ref={outerMatRef}
            color={data.baseColor}
            roughness={Math.max(0.06, data.roughness * 0.75)}
            metalness={Math.min(0.95, data.metalness + 0.15)}
            clearcoat={1}
            clearcoatRoughness={0.03}
            ior={1.52}
            envMapIntensity={1.9}
            transparent
            opacity={1}
          />
        </mesh>

        {/* Ultra-Clear Crystal Glass Dome (crisp reflections without hazing the friend photo inside) */}
        <mesh ref={crystalRef} visible={false} renderOrder={3}>
          <sphereGeometry args={[data.radius * 1.012, 36, 36]} />
          <meshPhysicalMaterial
            color="#ffffff"
            roughness={0.02}
            metalness={0.02}
            clearcoat={1}
            clearcoatRoughness={0.02}
            ior={1.52}
            envMapIntensity={1.6}
            transparent
            opacity={0.12}
            depthWrite={false}
          />
        </mesh>

        {/* HIDDEN 3D FRIEND PHOTO SUSPENDED INSIDE THE CRYSTAL SPHERE */}
        <group ref={innerGroupRef} visible={false}>
          <mesh renderOrder={1}>
            <circleGeometry args={[data.radius * 0.85, 48]} />
            <meshBasicMaterial
              ref={photoMatRef}
              map={portraitTex}
              transparent
              opacity={0}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh>
            <torusGeometry args={[data.radius * 0.86, 0.0055, 10, 48]} />
            <meshStandardMaterial
              ref={ringMatRef}
              color="#f5d584"
              emissive="#d69c36"
              emissiveIntensity={0.7}
              metalness={0.92}
              roughness={0.18}
              transparent
              opacity={0}
            />
          </mesh>
        </group>

        {/* Swirling Golden Micro-Bokeh Inside the Crystal Sphere */}
        <points ref={bokehRef} geometry={bokehGeo} visible={false}>
          <pointsMaterial
            color="#ffe4a4"
            size={0.016}
            transparent
            opacity={0}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </points>
      </group>
    </group>
  );
};

interface PhotoOrnamentsProps {
  ornaments: PhotoOrnamentData[];
  selectedId: number | null;
  shakeSignal: number;
  onSelectOrnament: (ornament: PhotoOrnamentData, worldPos: THREE.Vector3) => void;
}

export const PhotoOrnaments: React.FC<PhotoOrnamentsProps> = ({
  ornaments,
  selectedId,
  shakeSignal,
  onSelectOrnament,
}) => {
  const { treePosition, treeHeight, baseY, maxRadius } = TREE_DIMS;

  // 34 additional decorative luxury filler baubles so the 11 photo ornaments blend seamlessly!
  const fillerBaubles = useMemo(() => {
    const rand = mulberry32(884422);
    const colors = ['#8b1522', '#d4ae58', '#174934', '#e0d9cc', '#6d4b3a', '#1d3354'];
    return Array.from({ length: 34 }, (_, i) => {
      const f = 0.08 + (i / 34) * 0.8;
      const angle = i * 2.39996 + 1.05;
      const profile = Math.pow(1 - f, 0.86);
      const r = maxRadius * profile * (1.02 + rand() * 0.08) + 0.12;
      const y = baseY + 0.2 + f * (treeHeight - baseY - 0.55);
      return {
        pos: [Math.cos(angle) * r, y - 0.08, Math.sin(angle) * r] as [number, number, number],
        radius: 0.075 + rand() * 0.032,
        color: colors[i % colors.length],
        metalness: i % 2 === 0 ? 0.82 : 0.42,
        roughness: 0.12 + rand() * 0.1,
      };
    });
  }, [baseY, treeHeight, maxRadius]);

  return (
    <group position={treePosition}>
      {/* 11 Interactive Hidden-Photo Luxury Baubles */}
      {ornaments.map((orn) => (
        <SinglePhotoBauble
          key={orn.id}
          data={orn}
          isSelected={selectedId === orn.id}
          shakeSignal={shakeSignal}
          onSelect={onSelectOrnament}
        />
      ))}

      {/* 34 Decorative Luxury Filler Baubles */}
      {fillerBaubles.map((fb, idx) => (
        <group key={idx} position={fb.pos}>
          <mesh castShadow>
            <sphereGeometry args={[fb.radius, 20, 20]} />
            <meshPhysicalMaterial
              color={fb.color}
              roughness={fb.roughness}
              metalness={fb.metalness}
              clearcoat={1}
              clearcoatRoughness={0.05}
              ior={1.52}
              envMapIntensity={1.55}
            />
          </mesh>
          <mesh position={[0, fb.radius + 0.008, 0]}>
            <cylinderGeometry args={[0.016, 0.022, 0.024, 10]} />
            <meshStandardMaterial color="#e2c072" roughness={0.22} metalness={0.94} />
          </mesh>
        </group>
      ))}
    </group>
  );
};
