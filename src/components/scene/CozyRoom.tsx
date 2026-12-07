import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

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
  const steamRefs = useRef<Array<THREE.Mesh | null>>([]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    steamRefs.current.forEach((m, i) => {
      if (!m) return;
      const p = (t * 0.45 + i * 0.33) % 1;
      m.position.y = 0.72 + p * 0.28;
      m.position.x = Math.sin(t * 1.8 + i * 2) * 0.025;
      m.scale.setScalar(0.6 + p * 1.1);
      (m.material as THREE.MeshBasicMaterial).opacity = Math.sin(p * Math.PI) * 0.28;
    });
  });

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

        {/* Glowing Winter Moon & Subtle Stars Beyond the Window */}
        <mesh position={[0.68, 1.38, -0.02]}>
          <circleGeometry args={[0.22, 24]} />
          <meshBasicMaterial color="#e6f0ff" toneMapped={false} />
        </mesh>

        {/* Warm Draping Fairy Lights Along the Top of the Window Frame */}
        {Array.from({ length: 11 }, (_, idx) => {
          const x = -1.2 + (idx / 10) * 2.4;
          const sag = -Math.sin((idx / 10) * Math.PI) * 0.22;
          return (
            <mesh key={idx} position={[x, 2.12 + sag, 0.12]}>
              <sphereGeometry args={[0.024, 8, 8]} />
              <meshBasicMaterial color="#ffdb90" toneMapped={false} />
            </mesh>
          );
        })}

        {/* Cool Blue Winter Moonlight Softly Entering the Room */}
        <pointLight color="#8ab8f0" intensity={4.8} distance={10} decay={1.6} position={[0, 0.4, 1.1]} />
      </group>

      {/* COZY VELVET ARMCHAIR NEAR THE FIREPLACE (Adds Warm Living-Room Soul!) */}
      <group position={[-4.25, 0, -0.95]} rotation={[0, 0.72, 0]}>
        {/* Seat Cushion */}
        <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.02, 0.26, 0.96]} />
          <meshStandardMaterial color="#1f4234" roughness={0.86} />
        </mesh>
        {/* Backrest */}
        <mesh position={[0, 0.92, -0.38]} rotation={[-0.14, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.02, 0.86, 0.22]} />
          <meshStandardMaterial color="#1b3a2d" roughness={0.86} />
        </mesh>
        {/* Left & Right Armrests */}
        {[-0.46, 0.46].map((ax, i) => (
          <mesh key={i} position={[ax, 0.65, 0.02]} castShadow receiveShadow>
            <boxGeometry args={[0.16, 0.34, 0.92]} />
            <meshStandardMaterial color="#1b3a2d" roughness={0.86} />
          </mesh>
        ))}
        {/* Cream Knit Throw Pillow */}
        <mesh position={[0.16, 0.72, -0.18]} rotation={[-0.25, -0.2, 0.14]} castShadow>
          <boxGeometry args={[0.42, 0.38, 0.15]} />
          <meshStandardMaterial color="#ebe2d3" roughness={0.94} />
        </mesh>
        {/* 4 Tapered Oak Legs */}
        {[
          [-0.4, -0.36],
          [0.4, -0.36],
          [-0.4, 0.36],
          [0.4, 0.36],
        ].map(([lx, lz], i) => (
          <mesh key={i} position={[lx, 0.16, lz]}>
            <cylinderGeometry args={[0.032, 0.02, 0.32, 10]} />
            <meshStandardMaterial color="#422a1b" roughness={0.5} />
          </mesh>
        ))}
      </group>

      {/* SMALL OAK SIDE TABLE WITH STEAMING HOT COCOA MUG */}
      <group position={[-3.05, 0, 0.05]}>
        <mesh position={[0, 0.58, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.38, 0.38, 0.045, 28]} />
          <meshStandardMaterial color="#4a301e" roughness={0.44} />
        </mesh>
        <mesh position={[0, 0.29, 0]}>
          <cylinderGeometry args={[0.045, 0.06, 0.56, 14]} />
          <meshStandardMaterial color="#3c2618" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.24, 0.26, 0.04, 24]} />
          <meshStandardMaterial color="#3c2618" roughness={0.5} />
        </mesh>
        {/* Ceramic Cocoa Mug */}
        <mesh position={[0.08, 0.66, 0.04]}>
          <cylinderGeometry args={[0.055, 0.048, 0.11, 16]} />
          <meshStandardMaterial color="#e8dfd2" roughness={0.28} />
        </mesh>
        <mesh position={[0.08, 0.705, 0.04]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.048, 16]} />
          <meshStandardMaterial color="#452414" roughness={0.2} />
        </mesh>
        {/* Animated Rising Hot Cocoa Steam */}
        {[0, 1, 2].map((i) => (
          <mesh
            key={i}
            ref={(el) => {
              steamRefs.current[i] = el;
            }}
            position={[0.08, 0.76, 0.04]}
          >
            <sphereGeometry args={[0.032, 8, 8]} />
            <meshBasicMaterial color="#fff8ee" transparent opacity={0.22} depthWrite={false} />
          </mesh>
        ))}
      </group>

      {/* WARM ARCHITECTURAL BRASS & LINEN FLOOR LAMP (Right Corner Glow!) */}
      <group position={[5.35, 0, -3.1]}>
        <mesh position={[0, 0.025, 0]}>
          <cylinderGeometry args={[0.26, 0.28, 0.05, 24]} />
          <meshStandardMaterial color="#d4b062" roughness={0.26} metalness={0.9} />
        </mesh>
        <mesh position={[0, 1.38, 0]}>
          <cylinderGeometry args={[0.022, 0.026, 2.7, 12]} />
          <meshStandardMaterial color="#d4b062" roughness={0.26} metalness={0.9} />
        </mesh>
        {/* Glowing Warm Linen Lampshade */}
        <mesh position={[0, 2.65, 0]}>
          <cylinderGeometry args={[0.24, 0.36, 0.46, 28, 1, true]} />
          <meshStandardMaterial
            color="#fff1d8"
            emissive="#ffbc66"
            emissiveIntensity={0.85}
            roughness={0.85}
            side={THREE.DoubleSide}
          />
        </mesh>
        <pointLight position={[0, 2.55, 0]} color="#ffc878" intensity={6.5} distance={9.5} decay={1.6} />
      </group>
    </group>
  );
};
