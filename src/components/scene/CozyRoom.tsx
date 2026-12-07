import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';

/**
 * Generates a crisp 1024x1024 warm European oak hardwood floor texture
 * with smooth subtle grain and realistic satin plank joints.
 */
function createLuxuryOakFloorTexture() {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3d281a';
  ctx.fillRect(0, 0, size, size);

  const plankH = 128;
  for (let row = 0; row < size / plankH; row++) {
    const y = row * plankH;
    const offset = (row % 2) * 256;
    for (let col = -1; col < 3; col++) {
      const x = col * 512 + offset;
      const tone = 48 + ((row * 13 + col * 29) % 16);
      const grad = ctx.createLinearGradient(x, y, x + 512, y + plankH);
      grad.addColorStop(0, `rgb(${tone + 26}, ${tone + 8}, ${tone - 6})`);
      grad.addColorStop(0.5, `rgb(${tone + 20}, ${tone + 4}, ${tone - 10})`);
      grad.addColorStop(1, `rgb(${tone + 24}, ${tone + 6}, ${tone - 8})`);
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, 510, plankH - 2);

      // Soft natural wood grain fibers
      ctx.strokeStyle = 'rgba(28, 15, 7, 0.14)';
      ctx.lineWidth = 1.5;
      for (let g = 0; g < 18; g++) {
        const gy = y + 6 + g * 6.8;
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.bezierCurveTo(x + 170, gy + (g % 2 ? 2.5 : -2.5), x + 340, gy - (g % 2 ? 2.5 : -2.5), x + 510, gy);
        ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(18, 10, 5, 0.52)';
    ctx.fillRect(0, y + plankH - 2, size, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates a soft woven cream bouclé circular rug texture.
 */
function createCreamRugTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createRadialGradient(256, 256, 40, 256, 256, 256);
  g.addColorStop(0, '#ebe3d5');
  g.addColorStop(0.85, '#ddd3c2');
  g.addColorStop(1, '#cfc3ae');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,252,245,0.18)' : 'rgba(120,105,85,0.08)';
    ctx.fillRect(x, y, 2.5, 2.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Modern Luxury Architectural Living Room:
 * - Crisp 1024px warm oak hardwood floor + plush round cream bouclé rug
 * - Warm muted taupe/charcoal architectural paneled walls with 3D wainscoting frames
 * - Tall recessed winter window with soft draped cream curtains & winter night sky
 * - Fully enclosed proportions so orbiting never reveals dark empty void
 */
export const CozyRoom: React.FC = () => {
  const floorMap = useMemo(() => createLuxuryOakFloorTexture(), []);
  const rugMap = useMemo(() => createCreamRugTexture(), []);

  useEffect(() => {
    return () => {
      floorMap.dispose();
      rugMap.dispose();
    };
  }, [floorMap, rugMap]);

  return (
    <group>
      {/* Warm Satin European Oak Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[24, 24]} />
        <meshStandardMaterial
          map={floorMap}
          roughness={0.36}
          metalness={0.05}
          envMapIntensity={0.75}
        />
      </mesh>

      {/* Soft Round Cream Bouclé Rug Under the Tree */}
      <mesh position={[0.4, 0.012, 0.25]} receiveShadow>
        <cylinderGeometry args={[2.95, 3.0, 0.024, 64]} />
        <meshStandardMaterial map={rugMap} roughness={0.95} metalness={0.0} />
      </mesh>

      {/* Single-Sided Inward-Facing Architectural Room Walls (Backface-culled from outside -> NEVER blocks the tree on 360° orbit!) */}
      {/* Back wall (faces +Z into room) */}
      <mesh position={[0, 4.6, -5.6]} receiveShadow>
        <planeGeometry args={[20, 9.2]} />
        <meshStandardMaterial color="#2b2522" roughness={0.86} side={THREE.FrontSide} />
      </mesh>
      {/* Front wall (faces -Z into room) */}
      <mesh position={[0, 4.6, 11.8]} rotation={[0, Math.PI, 0]} receiveShadow>
        <planeGeometry args={[20, 9.2]} />
        <meshStandardMaterial color="#25201d" roughness={0.88} side={THREE.FrontSide} />
      </mesh>
      {/* Left wall (faces +X into room) */}
      <mesh position={[-9.2, 4.6, 3.1]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[18, 9.2]} />
        <meshStandardMaterial color="#26211e" roughness={0.88} side={THREE.FrontSide} />
      </mesh>
      {/* Right wall (faces -X into room) */}
      <mesh position={[9.2, 4.6, 3.1]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[18, 9.2]} />
        <meshStandardMaterial color="#26211e" roughness={0.88} side={THREE.FrontSide} />
      </mesh>
      {/* Ceiling (faces -Y into room) */}
      <mesh position={[0, 9.1, 3.1]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[20, 18.5]} />
        <meshStandardMaterial color="#221d1b" roughness={0.92} side={THREE.FrontSide} />
      </mesh>

      {/* Clean Architectural Baseboard & Chair-Rail Molding */}
      <mesh position={[0, 0.14, -5.54]}>
        <boxGeometry args={[18.4, 0.28, 0.06]} />
        <meshStandardMaterial color="#352e2a" roughness={0.62} />
      </mesh>
      <mesh position={[0, 1.35, -5.54]}>
        <boxGeometry args={[18.4, 0.055, 0.05]} />
        <meshStandardMaterial color="#352e2a" roughness={0.62} />
      </mesh>

      {/* Subtle Architectural Wall Paneling Frames on Back Wall */}
      {[-6.2, -0.1, 6.4].map((px, i) => (
        <group key={i} position={[px, 3.5, -5.54]}>
          <mesh position={[0, 1.85, 0]}>
            <boxGeometry args={[2.1, 0.04, 0.035]} />
            <meshStandardMaterial color="#362f2b" roughness={0.65} />
          </mesh>
          <mesh position={[0, -1.85, 0]}>
            <boxGeometry args={[2.1, 0.04, 0.035]} />
            <meshStandardMaterial color="#362f2b" roughness={0.65} />
          </mesh>
          <mesh position={[-1.05, 0, 0]}>
            <boxGeometry args={[0.04, 3.74, 0.035]} />
            <meshStandardMaterial color="#362f2b" roughness={0.65} />
          </mesh>
          <mesh position={[1.05, 0, 0]}>
            <boxGeometry args={[0.04, 3.74, 0.035]} />
            <meshStandardMaterial color="#362f2b" roughness={0.65} />
          </mesh>
        </group>
      ))}

      {/* Tall Modern Winter Window with Draped Linen Curtains (Right Side) */}
      <group position={[3.8, 3.25, -5.52]}>
        {/* Deep Twilight Night Sky Backdrop */}
        <mesh position={[0, 0, -0.05]}>
          <planeGeometry args={[2.6, 4.4]} />
          <meshBasicMaterial color="#0c182e" />
        </mesh>

        {/* Crisp Matte-Black Architectural Window Frame & Mullions */}
        <mesh position={[0, 2.22, 0.02]}>
          <boxGeometry args={[2.72, 0.1, 0.12]} />
          <meshStandardMaterial color="#1c1918" roughness={0.45} metalness={0.35} />
        </mesh>
        <mesh position={[0, -2.22, 0.04]}>
          <boxGeometry args={[2.84, 0.12, 0.18]} />
          <meshStandardMaterial color="#3a322d" roughness={0.55} />
        </mesh>
        <mesh position={[-1.32, 0, 0.02]}>
          <boxGeometry args={[0.1, 4.5, 0.12]} />
          <meshStandardMaterial color="#1c1918" roughness={0.45} metalness={0.35} />
        </mesh>
        <mesh position={[1.32, 0, 0.02]}>
          <boxGeometry args={[0.1, 4.5, 0.12]} />
          <meshStandardMaterial color="#1c1918" roughness={0.45} metalness={0.35} />
        </mesh>
        <mesh position={[0, 0, 0.03]}>
          <boxGeometry args={[0.045, 4.4, 0.08]} />
          <meshStandardMaterial color="#1c1918" roughness={0.45} metalness={0.35} />
        </mesh>
        <mesh position={[0, 0.72, 0.03]}>
          <boxGeometry args={[2.6, 0.045, 0.08]} />
          <meshStandardMaterial color="#1c1918" roughness={0.45} metalness={0.35} />
        </mesh>
        <mesh position={[0, -0.72, 0.03]}>
          <boxGeometry args={[2.6, 0.045, 0.08]} />
          <meshStandardMaterial color="#1c1918" roughness={0.45} metalness={0.35} />
        </mesh>

        {/* Soft Draped Warm-Ivory Floor-Length Linen Curtains */}
        {[-1.58, 1.58].map((cx, idx) => (
          <mesh key={idx} position={[cx, -0.25, 0.16]} castShadow>
            <cylinderGeometry args={[0.26, 0.34, 5.9, 18]} />
            <meshStandardMaterial color="#d8cec0" roughness={0.92} />
          </mesh>
        ))}

        {/* Cool Blue Winter Moonlight Softly Entering the Room */}
        <pointLight color="#8ab8f0" intensity={4.8} distance={10} decay={1.6} position={[0, 0.4, 1.1]} />
      </group>
    </group>
  );
};
