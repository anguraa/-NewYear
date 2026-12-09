import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { createFireMaterial } from '../../shaders/fireShader';
import { soundEngine } from '../../utils/soundEngine';

/**
 * Generates a subtle luxury warm travertine / limewash plaster texture
 * (smooth organic architectural finish — zero blocky pixelated bricks!).
 */
function createTravertineTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c8bfb2';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1200; i++) {
    const y = Math.random() * size;
    const x = Math.random() * size;
    const w = 24 + Math.random() * 110;
    const h = 2 + Math.random() * 6;
    const shade = 178 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgba(${shade}, ${shade - 8}, ${shade - 18}, 0.14)`;
    ctx.fillRect(x, y, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Luxury 3D Brass & Dark-Walnut Mantelpiece New Year Countdown Clock.
 * Uses a live CanvasTexture updated once per second — zero HTML overlay,
 * true 3D perspective right beneath the antique gold mirror on the oak mantel!
 */
const MantelCountdownClock: React.FC = () => {
  const { tex, draw } = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 200;
    const ctx = canvas.getContext('2d')!;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;

    const renderClock = () => {
      const now = new Date();
      const nextYear = now.getFullYear() + 1;
      const target = new Date(nextYear, 0, 1, 0, 0, 0).getTime();
      const diff = Math.max(0, target - now.getTime());
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const mins = Math.floor((diff / (1000 * 60)) % 60);
      const secs = Math.floor((diff / 1000) % 60);
      const pad = (n: number) => String(n).padStart(2, '0');

      // Deep warm espresso-obsidian dial background
      const grad = ctx.createLinearGradient(0, 0, 0, 200);
      grad.addColorStop(0, '#1a110b');
      grad.addColorStop(0.5, '#120b07');
      grad.addColorStop(1, '#1d130c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 200);

      // Subtle inner brass hairline border
      ctx.strokeStyle = 'rgba(240, 209, 140, 0.55)';
      ctx.lineWidth = 4;
      ctx.strokeRect(10, 10, 492, 180);

      // Header label
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f0d18c';
      ctx.font = '600 22px "Noto Serif Georgian", Georgia, serif';
      ctx.fillText(`✦  ახალ ${nextYear} წლამდე  ✦`, 256, 44);

      // Warm glowing digits
      ctx.shadowColor = 'rgba(255, 198, 92, 0.85)';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#fff3cf';
      ctx.font = '700 58px "Courier New", Consolas, monospace';
      ctx.fillText(`${pad(days)} : ${pad(hours)} : ${pad(mins)} : ${pad(secs)}`, 256, 114);
      ctx.shadowBlur = 0;

      // Unit sub-labels aligned under each segment
      ctx.fillStyle = 'rgba(240, 209, 140, 0.72)';
      ctx.font = '600 16px "Noto Sans Georgian", sans-serif';
      ctx.fillText('დღე', 92, 164);
      ctx.fillText('საათი', 202, 164);
      ctx.fillText('წუთი', 310, 164);
      ctx.fillText('წამი', 420, 164);

      texture.needsUpdate = true;
    };

    renderClock();
    return { tex: texture, draw: renderClock };
  }, []);

  useEffect(() => {
    const id = window.setInterval(draw, 1000);
    return () => {
      window.clearInterval(id);
      tex.dispose();
    };
  }, [draw, tex]);

  return (
    <group position={[0, 2.86, 0.54]}>
      {/* Stepped Dark-Walnut Pedestal Base resting cleanly on the oak mantel (y = 2.57) */}
      <mesh position={[0, -0.255, 0]}>
        <boxGeometry args={[1.18, 0.06, 0.22]} />
        <meshStandardMaterial color="#2c1a10" roughness={0.38} metalness={0.12} />
      </mesh>
      {/* Brushed Brass Trim Strip on Base */}
      <mesh position={[0, -0.22, 0.095]}>
        <boxGeometry args={[1.14, 0.016, 0.035]} />
        <meshStandardMaterial color="#dfb968" roughness={0.22} metalness={0.92} />
      </mesh>
      {/* Main Walnut & Brass Clock Body */}
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[1.1, 0.48, 0.16]} />
        <meshStandardMaterial color="#321e13" roughness={0.36} metalness={0.14} />
      </mesh>
      {/* Gilded Brass Outer Bezel Frame */}
      <mesh position={[0, 0.02, 0.075]}>
        <boxGeometry args={[1.04, 0.42, 0.03]} />
        <meshStandardMaterial color="#dfb968" roughness={0.22} metalness={0.94} />
      </mesh>
      {/* Live Glowing Countdown Dial Face */}
      <mesh position={[0, 0.02, 0.093]}>
        <planeGeometry args={[0.97, 0.36]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
};

/**
 * Modern Luxury Architectural Fireplace:
 * - Smooth warm travertine/limewash chimney breast & marble hearth slab
 * - Matte-black steel recessed firebox with charred logs, glowing embers & GLSL flames
 * - Warm oak mantelpiece with minimalist brass candlesticks & knit stockings
 * - Dynamic flickering fire PointLight (shadow-free for 60 FPS smoothness!)
 */
export const Fireplace: React.FC = () => {
  const fireLightRef = useRef<THREE.PointLight>(null);
  const sparksRef = useRef<THREE.Points>(null);
  const flareBoostRef = useRef(0);

  const stoneTex = useMemo(() => createTravertineTexture(), []);
  const fireMat1 = useMemo(() => createFireMaterial(), []);
  const fireMat2 = useMemo(() => createFireMaterial(), []);

  const { sparkGeo, sparkSpeeds } = useMemo(() => {
    const count = 36;
    const pos = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 0.9;
      pos[i * 3 + 1] = 0.35 + Math.random() * 1.3;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 0.36;
      speeds[i] = 0.35 + Math.random() * 0.6;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return { sparkGeo: g, sparkSpeeds: speeds };
  }, []);

  useEffect(() => {
    return () => {
      stoneTex.dispose();
      fireMat1.dispose();
      fireMat2.dispose();
      sparkGeo.dispose();
    };
  }, [stoneTex, fireMat1, fireMat2, sparkGeo]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();

    if (flareBoostRef.current > 0) {
      flareBoostRef.current = Math.max(0, flareBoostRef.current - dt * 1.4);
    }
    const boost = flareBoostRef.current;
    fireMat1.uniforms.uTime.value = t;
    fireMat2.uniforms.uTime.value = t + 3.4;
    fireMat1.uniforms.uIntensity.value = 1.0 + boost * 0.75;
    fireMat2.uniforms.uIntensity.value = 1.0 + boost * 0.75;

    if (fireLightRef.current) {
      fireLightRef.current.intensity =
        12.5 + boost * 9.0 + Math.sin(t * 7.6) * 1.5 + Math.cos(t * 14.1) * 0.9;
      fireLightRef.current.position.x = Math.sin(t * 6.2) * 0.05;
      fireLightRef.current.position.y = 0.9 + Math.cos(t * 8.8) * 0.04;
    }

    if (sparksRef.current) {
      const arr = sparksRef.current.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < sparkSpeeds.length; i++) {
        const i3 = i * 3;
        arr[i3 + 1] += sparkSpeeds[i] * dt;
        arr[i3] += Math.sin(t * 3.6 + i) * 0.12 * dt;
        if (arr[i3 + 1] > 1.75) {
          arr[i3 + 1] = 0.34;
          arr[i3] = (Math.random() - 0.5) * 0.8;
        }
      }
      sparksRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });

  return (
    <group position={[-3.65, 0, -5.55]} rotation={[0, 0.14, 0]}>
      {/* Smooth Honed Travertine Hearth Slab */}
      <mesh position={[0, 0.11, 0.24]} receiveShadow>
        <boxGeometry args={[3.15, 0.22, 1.38]} />
        <meshStandardMaterial map={stoneTex} color="#d6cdc0" roughness={0.52} metalness={0.04} />
      </mesh>

      {/* Smooth Limewash Chimney Surround Pillars */}
      <mesh position={[-1.08, 1.32, 0]} receiveShadow>
        <boxGeometry args={[0.72, 2.24, 0.98]} />
        <meshStandardMaterial map={stoneTex} color="#bfb4a4" roughness={0.78} />
      </mesh>
      <mesh position={[1.08, 1.32, 0]} receiveShadow>
        <boxGeometry args={[0.72, 2.24, 0.98]} />
        <meshStandardMaterial map={stoneTex} color="#bfb4a4" roughness={0.78} />
      </mesh>

      {/* Tall Tapered Architectural Chimney Breast */}
      <mesh position={[0, 5.7, 0]} receiveShadow>
        <boxGeometry args={[2.88, 6.6, 0.98]} />
        <meshStandardMaterial map={stoneTex} color="#bfb4a4" roughness={0.8} />
      </mesh>

      {/* Recessed Matte-Black Steel Firebox Frame & Interior */}
      <mesh position={[0, 1.25, -0.36]}>
        <boxGeometry args={[1.55, 2.05, 0.18]} />
        <meshStandardMaterial color="#121010" roughness={0.88} metalness={0.25} />
      </mesh>
      <mesh position={[0, 2.34, 0.46]}>
        <boxGeometry args={[1.64, 0.08, 0.12]} />
        <meshStandardMaterial color="#1c1918" roughness={0.45} metalness={0.55} />
      </mesh>

      {/* Architectural Stepped Crown Molding Under the Oak Mantel */}
      <mesh position={[0, 2.35, 0.12]}>
        <boxGeometry args={[3.14, 0.1, 1.14]} />
        <meshStandardMaterial color="#3b2618" roughness={0.48} />
      </mesh>

      {/* Clean Solid Warm-Oak Mantelpiece Shelf */}
      <mesh position={[0, 2.48, 0.12]} receiveShadow>
        <boxGeometry args={[3.32, 0.18, 1.28]} />
        <meshStandardMaterial color="#4a3120" roughness={0.4} metalness={0.06} />
      </mesh>

      {/* Wrought-Iron Fireplace Log Grate */}
      <group position={[0, 0.25, 0.04]}>
        {[-0.32, -0.16, 0, 0.16, 0.32].map((gx, idx) => (
          <mesh key={idx} position={[gx, 0.04, 0]}>
            <boxGeometry args={[0.025, 0.025, 0.56]} />
            <meshStandardMaterial color="#1a1716" roughness={0.5} metalness={0.82} />
          </mesh>
        ))}
        <mesh position={[0, 0.04, 0.26]}>
          <boxGeometry args={[0.78, 0.032, 0.032]} />
          <meshStandardMaterial color="#1a1716" roughness={0.5} metalness={0.82} />
        </mesh>
      </group>

      {/* Charred Oak Logs & Glowing Ember Bed */}
      <mesh position={[0, 0.34, 0.04]} rotation={[0.08, 0.24, Math.PI / 2]}>
        <cylinderGeometry args={[0.085, 0.1, 0.92, 12]} />
        <meshStandardMaterial color="#24160e" emissive="#8a2404" emissiveIntensity={0.52} roughness={0.94} />
      </mesh>
      <mesh position={[-0.08, 0.43, -0.05]} rotation={[-0.12, -0.32, Math.PI / 2 - 0.18]}>
        <cylinderGeometry args={[0.08, 0.095, 0.88, 12]} />
        <meshStandardMaterial color="#22140c" emissive="#7d1f03" emissiveIntensity={0.48} roughness={0.94} />
      </mesh>
      <mesh position={[0.11, 0.45, 0.02]} rotation={[0.18, 0.38, Math.PI / 2 + 0.2]}>
        <cylinderGeometry args={[0.075, 0.09, 0.84, 12]} />
        <meshStandardMaterial color="#24160e" emissive="#942805" emissiveIntensity={0.55} roughness={0.94} />
      </mesh>
      <mesh position={[0, 0.26, 0]} scale={[1.3, 0.2, 0.82]}>
        <sphereGeometry args={[0.42, 14, 10]} />
        <meshBasicMaterial color="#ff5e14" toneMapped={false} />
      </mesh>

      {/* Custom GLSL Layered Flames (Tap fireplace to stoke flames + crackle sound!) */}
      <mesh
        position={[0, 0.86, 0.04]}
        material={fireMat1}
        onClick={(e) => {
          e.stopPropagation();
          flareBoostRef.current = 1.25;
          soundEngine.playFireCrackle();
        }}
      >
        <planeGeometry args={[1.12, 1.18, 12, 16]} />
      </mesh>
      <mesh position={[0, 0.84, 0.04]} rotation={[0, Math.PI * 0.42, 0]} material={fireMat2}>
        <planeGeometry args={[1.0, 1.1, 12, 16]} />
      </mesh>

      {/* Rising Ember Sparks */}
      <points ref={sparksRef} geometry={sparkGeo}>
        <pointsMaterial
          color="#ffb247"
          size={0.05}
          transparent
          opacity={0.9}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </points>

      {/* Warm Flickering Firelight (No costly cubemap shadow pass -> silky 60 FPS!) */}
      <pointLight
        ref={fireLightRef}
        color="#ff7b29"
        intensity={12.5}
        distance={13}
        decay={1.55}
        position={[0, 0.9, 0.72]}
      />

      {/* Minimalist Brass Pillar Candles on Mantel */}
      {[
        { x: -1.1, h: 0.34 },
        { x: -0.88, h: 0.22 },
        { x: 1.05, h: 0.3 },
      ].map((c, idx) => (
        <group key={idx} position={[c.x, 2.57, 0.62]}>
          <mesh position={[0, 0.015, 0]}>
            <cylinderGeometry args={[0.075, 0.082, 0.03, 18]} />
            <meshStandardMaterial color="#d8b566" roughness={0.25} metalness={0.92} />
          </mesh>
          <mesh position={[0, 0.03 + c.h * 0.5, 0]}>
            <cylinderGeometry args={[0.05, 0.054, c.h, 16]} />
            <meshStandardMaterial color="#f5ede0" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.03 + c.h + 0.034, 0]} scale={[0.72, 1.65, 0.72]}>
            <sphereGeometry args={[0.02, 8, 8]} />
            <meshBasicMaterial color="#ffda82" toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* Luxury 3D Brass & Walnut New Year Countdown Clock Centered Under the Mirror */}
      <MantelCountdownClock />

      {/* Antique Gold-Framed Round Mirror Hanging Above the Oak Mantel */}
      <group position={[0, 4.18, 0.51]}>
        <mesh>
          <torusGeometry args={[0.72, 0.045, 14, 48]} />
          <meshStandardMaterial color="#dfb968" roughness={0.24} metalness={0.94} />
        </mesh>
        <mesh position={[0, 0, -0.01]}>
          <circleGeometry args={[0.7, 48]} />
          <meshStandardMaterial color="#3c342e" roughness={0.06} metalness={0.96} envMapIntensity={1.6} />
        </mesh>
      </group>

      {/* Lush Evergreen Pine Garland & Warm Fairy Lights Draped Across the Mantel */}
      <group position={[0, 2.58, 0.68]}>
        {Array.from({ length: 15 }, (_, idx) => {
          const x = -1.42 + (idx / 14) * 2.84;
          const sag = -Math.sin((idx / 14) * Math.PI) * 0.06;
          return (
            <group key={idx} position={[x, sag, 0]}>
              <mesh rotation={[0.2, idx * 0.7, 0.3]}>
                <dodecahedronGeometry args={[0.11, 0]} />
                <meshStandardMaterial color={idx % 2 === 0 ? '#184729' : '#225934'} roughness={0.82} />
              </mesh>
              {idx % 2 === 0 && (
                <mesh position={[0, 0.04, 0.09]}>
                  <sphereGeometry args={[0.022, 8, 8]} />
                  <meshBasicMaterial color="#ffda8c" toneMapped={false} />
                </mesh>
              )}
            </group>
          );
        })}
      </group>

      {/* Cozy Cream & Burgundy Knit Stockings */}
      {['#8c1d28', '#ebe2d4', '#1d4734'].map((col, idx) => (
        <group key={idx} position={[-0.52 + idx * 0.52, 2.34, 0.72]}>
          <mesh>
            <cylinderGeometry args={[0.078, 0.078, 0.095, 14]} />
            <meshStandardMaterial color="#f4eee4" roughness={0.95} />
          </mesh>
          <mesh position={[0, -0.2, 0]}>
            <cylinderGeometry args={[0.068, 0.064, 0.31, 14]} />
            <meshStandardMaterial color={col} roughness={0.92} />
          </mesh>
          <mesh position={[0.062, -0.35, 0]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.06, 0.1, 6, 12]} />
            <meshStandardMaterial color={col} roughness={0.92} />
          </mesh>
        </group>
      ))}
    </group>
  );
};
