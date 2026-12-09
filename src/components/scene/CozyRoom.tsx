import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { ROOM_GALLERY_ITEMS } from '../../data/holidayData';
import { RoomGalleryItem } from '../../types/holiday';
import { soundEngine } from '../../utils/soundEngine';

/**
 * Generates realistic 1024x1024 European Oak Herringbone Parquet albedo + bump textures
 * with warm honey-walnut wood variation, fine grain fibers, and beveled plank seams.
 */
function createLuxuryOakFloorTextures() {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#332014';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);

  // Classic Herringbone Parquet Grid
  const cell = 64;
  const cols = size / cell;
  const rows = size / cell;

  for (let r = -2; r < rows + 2; r++) {
    for (let c = -2; c < cols + 2; c++) {
      const isHoriz = (r + c) % 2 === 0;
      const x = c * cell;
      const y = r * cell;
      const w = isHoriz ? cell * 2 : cell;
      const h = isHoriz ? cell : cell * 2;
      if ((isHoriz && (r + c) % 4 !== 0) || (!isHoriz && (r + c) % 4 !== 1)) continue;

      const seed = Math.abs(r * 37 + c * 73);
      const tone = 50 + (seed % 26);
      const grad = isHoriz
        ? ctx.createLinearGradient(x, y, x + w, y)
        : ctx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, `rgb(${tone + 30}, ${tone + 11}, ${tone - 5})`);
      grad.addColorStop(0.5, `rgb(${tone + 22}, ${tone + 6}, ${tone - 9})`);
      grad.addColorStop(1, `rgb(${tone + 27}, ${tone + 9}, ${tone - 6})`);

      ctx.fillStyle = grad;
      ctx.fillRect(x + 1.5, y + 1.5, w - 3, h - 3);

      bCtx.fillStyle = `rgb(${155 + (seed % 30)}, ${155 + (seed % 30)}, ${155 + (seed % 30)})`;
      bCtx.fillRect(x + 2, y + 2, w - 4, h - 4);

      // Fine organic wood grain streaks
      ctx.strokeStyle = 'rgba(24, 12, 5, 0.16)';
      ctx.lineWidth = 1.2;
      for (let g = 0; g < 7; g++) {
        ctx.beginPath();
        if (isHoriz) {
          const gy = y + 6 + g * 8.5;
          ctx.moveTo(x + 2, gy);
          ctx.bezierCurveTo(x + w * 0.35, gy + 2, x + w * 0.7, gy - 2, x + w - 2, gy);
        } else {
          const gx = x + 6 + g * 8.5;
          ctx.moveTo(gx, y + 2);
          ctx.bezierCurveTo(gx + 2, y + h * 0.35, gx - 2, y + h * 0.7, gx, y + h - 2);
        }
        ctx.stroke();
      }

      // Crisp dark beveled plank seam
      ctx.strokeStyle = 'rgba(16, 8, 3, 0.68)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      bCtx.strokeStyle = '#181818';
      bCtx.lineWidth = 2.5;
      bCtx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(5, 5);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(5, 5);

  return { map, bumpMap };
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
interface GalleryVideoFrameProps {
  item: RoomGalleryItem;
  pos: [number, number, number];
  rotY: number;
  w: number;
  h: number;
  onSelectMedia?: (item: RoomGalleryItem) => void;
}

const GalleryVideoFrame: React.FC<GalleryVideoFrameProps> = ({
  item,
  pos,
  rotY,
  w,
  h,
  onSelectMedia,
}) => {
  const [hovered, setHovered] = useState(false);

  // Smooth muted looping wall video (generateMipmaps=false keeps Android/iOS GPUs silky fast!)
  const videoTex = useMemo(() => {
    const vid = document.createElement('video');
    vid.src = item.src;
    vid.crossOrigin = 'anonymous';
    vid.loop = true;
    vid.muted = true;
    vid.defaultMuted = true;
    vid.playsInline = true;
    vid.setAttribute('playsinline', '');
    vid.setAttribute('webkit-playsinline', '');
    vid.preload = 'auto';
    vid.play().catch(() => {});

    const tex = new THREE.VideoTexture(vid);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    return { tex, vid };
  }, [item.src]);

  useEffect(() => {
    const resumeMuted = () => {
      if (videoTex.vid.paused) {
        videoTex.vid.play().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', resumeMuted, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', resumeMuted);
      videoTex.vid.pause();
      videoTex.vid.removeAttribute('src');
      videoTex.vid.load();
      videoTex.tex.dispose();
    };
  }, [videoTex]);

  return (
    <group
      position={pos}
      rotation={[0, rotY, 0]}
      scale={hovered ? 1.03 : 1}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelectMedia?.(item);
      }}
    >
      {/* Gilded Brass Frame */}
      <mesh>
        <boxGeometry args={[w + 0.16, h + 0.16, 0.06]} />
        <meshStandardMaterial
          color={hovered ? '#f0cf7b' : '#c9a252'}
          emissive={hovered ? '#c99636' : '#000000'}
          emissiveIntensity={hovered ? 0.35 : 0}
          metalness={0.84}
          roughness={0.24}
        />
      </mesh>
      {/* Warm Ivory Mat Border */}
      <mesh position={[0, 0, 0.032]}>
        <planeGeometry args={[w + 0.05, h + 0.05]} />
        <meshStandardMaterial color="#f4ece0" roughness={0.85} />
      </mesh>
      {/* Smooth Live Muted Looping Video Right on the Wall */}
      <mesh position={[0, 0, 0.036]}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={videoTex.tex} toneMapped={false} />
      </mesh>
      {/* Golden Play Button Badge (signals clickable video with sound!) */}
      <group position={[0, 0, 0.044]}>
        <mesh>
          <circleGeometry args={[0.17, 24]} />
          <meshBasicMaterial color="#120d0a" transparent opacity={0.68} />
        </mesh>
        <mesh position={[0, 0, 0.002]}>
          <ringGeometry args={[0.155, 0.178, 24]} />
          <meshBasicMaterial color="#f5d47e" />
        </mesh>
        <mesh position={[0.02, 0, 0.004]} rotation={[0, 0, -Math.PI / 2]}>
          <circleGeometry args={[0.075, 3]} />
          <meshBasicMaterial color="#ffe7a8" />
        </mesh>
      </group>
      {/* Subtle Brass Picture Lamp */}
      <mesh position={[0, h / 2 + 0.14, 0.12]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.022, 0.022, 0.42, 12]} />
        <meshStandardMaterial
          color="#d4af5a"
          emissive="#ffcf78"
          emissiveIntensity={0.65}
          metalness={0.88}
          roughness={0.2}
        />
      </mesh>
    </group>
  );
};

/**
 * Large, Ultra-Crisp Glowing New Year Countdown Mural mounted on the photo-free front wall.
 * High-res 1024x384 CanvasTexture updated every second — crystal clear from anywhere in the room!
 */
const WallCountdownMural: React.FC = () => {
  const { tex, draw } = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 384;
    const ctx = canvas.getContext('2d')!;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;

    const render = () => {
      const now = new Date();
      const nextYear = now.getFullYear() + 1;
      const target = new Date(nextYear, 0, 1, 0, 0, 0).getTime();
      const diff = Math.max(0, target - now.getTime());
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const mins = Math.floor((diff / (1000 * 60)) % 60);
      const secs = Math.floor((diff / 1000) % 60);
      const pad = (n: number) => String(n).padStart(2, '0');

      ctx.clearRect(0, 0, 1024, 384);

      // Subtle warm dark vignette plaque blending seamlessly into the wall
      const bg = ctx.createLinearGradient(0, 0, 0, 384);
      bg.addColorStop(0, 'rgba(26, 18, 13, 0.88)');
      bg.addColorStop(0.5, 'rgba(18, 12, 9, 0.94)');
      bg.addColorStop(1, 'rgba(26, 18, 13, 0.88)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1024, 384);

      // Double gold ornamental architectural border
      ctx.strokeStyle = 'rgba(240, 209, 140, 0.72)';
      ctx.lineWidth = 5;
      ctx.strokeRect(16, 16, 992, 352);
      ctx.strokeStyle = 'rgba(240, 209, 140, 0.28)';
      ctx.lineWidth = 2;
      ctx.strokeRect(28, 28, 968, 328);

      // Festive Georgian header
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(240, 209, 140, 0.55)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#f5d896';
      ctx.font = '700 40px "Noto Serif Georgian", Georgia, serif';
      ctx.fillText(`✦   ახალ ${nextYear} წლამდე დარჩა   ✦`, 512, 82);

      // Huge, ultra-sharp luminous golden digits
      ctx.shadowColor = 'rgba(255, 205, 100, 0.9)';
      ctx.shadowBlur = 24;
      ctx.fillStyle = '#fff9e6';
      ctx.font = '700 124px "Courier New", Consolas, monospace';
      ctx.fillText(`${pad(days)} : ${pad(hours)} : ${pad(mins)} : ${pad(secs)}`, 512, 212);
      ctx.shadowBlur = 0;

      // Crisp unit labels directly beneath each number column
      ctx.fillStyle = '#e8c97d';
      ctx.font = '600 30px "Noto Sans Georgian", sans-serif';
      ctx.fillText('დღე', 162, 314);
      ctx.fillText('საათი', 394, 314);
      ctx.fillText('წუთი', 630, 314);
      ctx.fillText('წამი', 862, 314);

      texture.needsUpdate = true;
    };

    render();
    return { tex: texture, draw: render };
  }, []);

  useEffect(() => {
    const id = window.setInterval(draw, 1000);
    return () => {
      window.clearInterval(id);
      tex.dispose();
    };
  }, [draw, tex]);

  return (
    <group position={[0.55, 4.15, 13.48]} rotation={[0, Math.PI, 0]}>
      {/* Gilded Brushed-Brass Outer Wall Frame */}
      <mesh>
        <boxGeometry args={[6.48, 2.52, 0.09]} />
        <meshStandardMaterial color="#d4af5a" roughness={0.25} metalness={0.9} />
      </mesh>
      {/* Ultra-Sharp Luminous Countdown Surface */}
      <mesh position={[0, 0, 0.052]}>
        <planeGeometry args={[6.24, 2.32]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      {/* Two Warm Brass Picture Sconces Above the Countdown Board */}
      {[-1.85, 1.85].map((sx, idx) => (
        <mesh key={idx} position={[sx, 1.42, 0.18]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.032, 0.032, 0.68, 12]} />
          <meshStandardMaterial
            color="#d4af5a"
            emissive="#ffcf78"
            emissiveIntensity={0.85}
            metalness={0.88}
            roughness={0.2}
          />
        </mesh>
      ))}
    </group>
  );
};

interface CozyRoomProps {
  onSelectMedia?: (item: RoomGalleryItem) => void;
  onSecretDiscover?: (key: 'cat' | 'moon') => void;
}

export const CozyRoom: React.FC<CozyRoomProps> = ({ onSelectMedia, onSecretDiscover }) => {
  const { map: floorMap, bumpMap: floorBump } = useMemo(() => createLuxuryOakFloorTextures(), []);
  const rugMap = useMemo(() => createCreamRugTexture(), []);
  const steamRefs = useRef<Array<THREE.Mesh | null>>([]);
  const catBodyRef = useRef<THREE.Group>(null);
  const catTailRef = useRef<THREE.Mesh>(null);
  const catHopRef = useRef(0);
  const sleighRef = useRef<THREE.Group>(null);
  const sleighTriggerRef = useRef(0);
  const [hoveredFrame, setHoveredFrame] = useState<string | null>(null);
  const [
    picTreeTex,
    picRoom1Tex,
    picRoom2Tex,
    galPic1,
    galPic2,
    galPic3,
    galPic4,
    galPic5,
    galPic6,
    galPic7,
    galPic8,
  ] = useTexture([
    './assets/room/room-tree.jpeg',
    './assets/room/room-1.jpg',
    './assets/room/room-2.jpg',
    './assets/gallery/photo-1.jpg',
    './assets/gallery/photo-2.jpg',
    './assets/gallery/photo-3.jpg',
    './assets/gallery/photo-4.jpg',
    './assets/gallery/photo-5.jpg',
    './assets/gallery/photo-6.jpg',
    './assets/gallery/photo-7.jpg',
    './assets/gallery/photo-8.jpg',
  ]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();
    steamRefs.current.forEach((m, i) => {
      if (!m) return;
      const p = (t * 0.45 + i * 0.33) % 1;
      m.position.y = 0.72 + p * 0.28;
      m.position.x = Math.sin(t * 1.8 + i * 2) * 0.025;
      m.scale.setScalar(0.6 + p * 1.1);
      (m.material as THREE.MeshBasicMaterial).opacity = Math.sin(p * Math.PI) * 0.28;
    });

    // Cozy sleeping ginger cat gentle breathing + tail flick + playful tap hop!
    if (catHopRef.current > 0) {
      catHopRef.current = Math.max(0, catHopRef.current - dt * 2.2);
    }
    if (catBodyRef.current) {
      const breath = 1 + Math.sin(t * 2.1) * 0.035;
      const hop = Math.sin(catHopRef.current * Math.PI) * 0.16;
      catBodyRef.current.scale.set(1, breath + hop * 0.4, 1);
      catBodyRef.current.position.y = 0.02 + hop;
    }
    if (catTailRef.current) {
      catTailRef.current.rotation.y = Math.sin(t * 1.9 + catHopRef.current * 8) * 0.28;
    }

    // Flying Santa Sleigh gliding across the snowy winter window sky every ~18s (or when moon is tapped!)
    if (sleighRef.current) {
      const cycle = (t + sleighTriggerRef.current) % 18;
      if (cycle < 4.5) {
        const u = cycle / 4.5;
        sleighRef.current.visible = true;
        sleighRef.current.position.set(
          THREE.MathUtils.lerp(-1.18, 1.18, u),
          1.05 + Math.sin(u * Math.PI * 2) * 0.18,
          -0.015
        );
      } else {
        sleighRef.current.visible = false;
      }
    }
  });

  useEffect(() => {
    return () => {
      floorMap.dispose();
      floorBump.dispose();
      rugMap.dispose();
    };
  }, [floorMap, floorBump, rugMap]);

  return (
    <group>
      {/* Warm Satin European Oak Herringbone Parquet Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[24, 24]} />
        <meshStandardMaterial
          map={floorMap}
          bumpMap={floorBump}
          bumpScale={0.025}
          roughness={0.32}
          metalness={0.07}
          envMapIntensity={0.85}
        />
      </mesh>

      {/* Soft Round Cream Bouclé Rug Centered Directly Under the Moved Tree */}
      <mesh position={[0.55, 0.012, 2.25]} receiveShadow>
        <cylinderGeometry args={[2.95, 3.0, 0.024, 64]} />
        <meshStandardMaterial map={rugMap} roughness={0.95} metalness={0.0} />
      </mesh>

      {/* Single-Sided Inward-Facing Architectural Room Walls (Backface-culled from outside -> NEVER blocks the tree on 360° orbit!) */}
      {/* Back wall (faces +Z into room, pushed slightly back so fireplace sits flush against it) */}
      <mesh position={[0, 4.9, -6.05]} receiveShadow>
        <planeGeometry args={[22, 9.8]} />
        <meshStandardMaterial color="#2b2522" roughness={0.86} side={THREE.FrontSide} />
      </mesh>
      {/* Front wall (faces -Z into room — expanded moderately to z=13.6 for full mobile portrait view!) */}
      <mesh position={[0, 4.9, 13.6]} rotation={[0, Math.PI, 0]} receiveShadow>
        <planeGeometry args={[22, 9.8]} />
        <meshStandardMaterial color="#25201d" roughness={0.88} side={THREE.FrontSide} />
      </mesh>

      {/* Large Glowing New Year Countdown Mounted on the Photo-Free Front Wall */}
      <WallCountdownMural />
      {/* Left wall (faces +X into room) */}
      <mesh position={[-10.2, 4.9, 4.0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[20.5, 9.8]} />
        <meshStandardMaterial color="#26211e" roughness={0.88} side={THREE.FrontSide} />
      </mesh>
      {/* Right wall (faces -X into room) */}
      <mesh position={[10.2, 4.9, 4.0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[20.5, 9.8]} />
        <meshStandardMaterial color="#26211e" roughness={0.88} side={THREE.FrontSide} />
      </mesh>
      {/* Ceiling (faces -Y into room) */}
      <mesh position={[0, 9.7, 4.0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[22, 20.5]} />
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

        {/* Glowing Winter Moon (Tap to summon Santa's Flying Sleigh!) */}
        <mesh
          position={[0.68, 1.38, -0.02]}
          onClick={(e) => {
            e.stopPropagation();
            sleighTriggerRef.current += 18 - ((performance.now() * 0.001 + sleighTriggerRef.current) % 18);
            soundEngine.playCrystalChime();
            onSecretDiscover?.('moon');
          }}
        >
          <circleGeometry args={[0.22, 24]} />
          <meshBasicMaterial color="#e6f0ff" toneMapped={false} />
        </mesh>

        {/* 🎅 Flying Santa Sleigh + Rudolph's Glowing Red Nose Gliding Outside the Window! */}
        <group ref={sleighRef} position={[0, 1.05, -0.015]} visible={false}>
          <mesh position={[-0.14, 0, 0]}>
            <boxGeometry args={[0.14, 0.055, 0.04]} />
            <meshBasicMaterial color="#b81d2c" />
          </mesh>
          <mesh position={[-0.14, 0.045, 0]}>
            <sphereGeometry args={[0.032, 8, 8]} />
            <meshBasicMaterial color="#e6303e" />
          </mesh>
          {/* Reindeer Silhouette + Glowing Red Rudolph Nose */}
          <mesh position={[0.08, 0.01, 0]}>
            <boxGeometry args={[0.11, 0.04, 0.03]} />
            <meshBasicMaterial color="#4a311e" />
          </mesh>
          <mesh position={[0.16, 0.025, 0.01]}>
            <sphereGeometry args={[0.018, 8, 8]} />
            <meshBasicMaterial color="#ff3b47" toneMapped={false} />
          </mesh>
        </group>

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

      {/* SCULPTED PLUSH VELVET ARMCHAIR WITH ROLLED ARMRESTS & SOFT PUFFED PILLOW */}
      <group position={[-4.25, 0, -0.75]} rotation={[0, 0.72, 0]}>
        {/* Sculpted Soft Rounded Seat Base & Plush Cushion */}
        <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.98, 0.16, 0.92]} />
          <meshStandardMaterial color="#18362a" roughness={0.88} />
        </mesh>
        <mesh position={[0, 0.49, 0.03]} scale={[1.05, 0.28, 0.96]} castShadow receiveShadow>
          <sphereGeometry args={[0.48, 28, 20]} />
          <meshStandardMaterial color="#214a39" roughness={0.9} />
        </mesh>

        {/* Contoured Plush Rounded Backrest Cushion */}
        <mesh position={[0, 0.94, -0.36]} rotation={[-0.16, 0, 0]} scale={[1.02, 0.98, 0.34]} castShadow receiveShadow>
          <sphereGeometry args={[0.48, 28, 20]} />
          <meshStandardMaterial color="#1b3e30" roughness={0.9} />
        </mesh>

        {/* Rolled Plush Velvet Armrests */}
        {[-0.48, 0.48].map((ax, i) => (
          <group key={i} position={[ax, 0.62, 0.02]}>
            <mesh position={[0, -0.08, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.16, 0.32, 0.86]} />
              <meshStandardMaterial color="#18362a" roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
              <capsuleGeometry args={[0.095, 0.74, 10, 18]} />
              <meshStandardMaterial color="#224c3b" roughness={0.88} />
            </mesh>
          </group>
        ))}

        {/* Soft Puffed Rounded Cream Knit Throw Pillow with Gold Piping */}
        <group position={[0.15, 0.73, -0.16]} rotation={[-0.24, -0.22, 0.12]}>
          <mesh scale={[1.0, 0.92, 0.42]} castShadow>
            <sphereGeometry args={[0.24, 24, 20]} />
            <meshStandardMaterial color="#efe6d7" roughness={0.94} />
          </mesh>
          <mesh rotation={[0, 0, 0]} scale={[1.0, 0.92, 1]}>
            <torusGeometry args={[0.225, 0.012, 8, 28]} />
            <meshStandardMaterial color="#d8b970" roughness={0.45} metalness={0.5} />
          </mesh>
        </group>

        {/* 4 Turned Walnut Legs with Brass Ferrules */}
        {[
          [-0.4, -0.36],
          [0.4, -0.36],
          [-0.4, 0.36],
          [0.4, 0.36],
        ].map(([lx, lz], i) => (
          <group key={i} position={[lx, 0, lz]}>
            <mesh position={[0, 0.17, 0]}>
              <cylinderGeometry args={[0.032, 0.02, 0.28, 12]} />
              <meshStandardMaterial color="#3d2416" roughness={0.45} />
            </mesh>
            <mesh position={[0, 0.025, 0]}>
              <cylinderGeometry args={[0.021, 0.018, 0.05, 12]} />
              <meshStandardMaterial color="#dfc072" roughness={0.25} metalness={0.92} />
            </mesh>
          </group>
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
        <pointLight position={[0, 2.55, 0]} color="#ffc878" intensity={7.2} distance={10.5} decay={1.55} />
      </group>

      {/* WARM FESTIVE EVERGREEN & FAIRY-LIGHT WALL GARLAND SWAG ACROSS BACK WALL */}
      <group position={[0, 5.25, -5.45]}>
        {Array.from({ length: 38 }, (_, i) => {
          const t = i / 37;
          const x = -7.8 + t * 15.6;
          const swag = Math.abs(Math.sin(t * Math.PI * 3)) * 0.62;
          const y = -swag;
          const isWarmAmber = i % 2 === 0;
          return (
            <group key={i} position={[x, y, 0.04]}>
              {/* Pine bough tuft */}
              <mesh rotation={[0, 0, (i % 2 ? 0.3 : -0.3)]}>
                <sphereGeometry args={[0.14, 7, 7]} />
                <meshStandardMaterial color="#184229" roughness={0.85} />
              </mesh>
              {/* Warm fairy bulb */}
              <mesh position={[0, -0.04, 0.08]}>
                <sphereGeometry args={[0.042, 8, 8]} />
                <meshBasicMaterial color={isWarmAmber ? '#ffe094' : '#fff5d6'} toneMapped={false} />
              </mesh>
              {/* Occasional ruby-red Christmas berry / mini bauble */}
              {i % 4 === 1 && (
                <mesh position={[0.04, -0.1, 0.09]}>
                  <sphereGeometry args={[0.055, 10, 10]} />
                  <meshStandardMaterial color="#b91c1c" metalness={0.55} roughness={0.22} />
                </mesh>
              )}
            </group>
          );
        })}
        <pointLight position={[0, -0.4, 0.9]} color="#ffcb7a" intensity={3.2} distance={13} decay={1.7} />
      </group>

      <group position={[-3.05, 0.6, 0.05]}>
        {/* Warm Festive Pillar Candle beside Hot Cocoa */}
        <mesh position={[-0.14, 0.11, -0.08]}>
          <cylinderGeometry args={[0.048, 0.052, 0.22, 14]} />
          <meshStandardMaterial color="#f5ebd6" roughness={0.45} />
        </mesh>
        <mesh position={[-0.14, 0.24, -0.08]}>
          <sphereGeometry args={[0.022, 8, 8]} />
          <meshBasicMaterial color="#ffcf66" toneMapped={false} />
        </mesh>
        <pointLight position={[-0.14, 0.32, -0.08]} color="#ffbe5c" intensity={1.8} distance={3.5} decay={2} />
      </group>

      {/* HANGING GOLDEN HOLIDAY STAR CHANDELIER (CEILING WARMTH) */}
      <group position={[0.4, 7.6, -0.4]}>
        <mesh position={[0, 0.75, 0]}>
          <cylinderGeometry args={[0.015, 0.015, 1.5, 8]} />
          <meshStandardMaterial color="#c9a252" metalness={0.9} roughness={0.22} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.85, 0.025, 10, 36]} />
          <meshStandardMaterial color="#d4af5a" metalness={0.9} roughness={0.22} />
        </mesh>
        {Array.from({ length: 8 }, (_, idx) => {
          const a = (idx / 8) * Math.PI * 2;
          return (
            <group key={idx} position={[Math.cos(a) * 0.85, 0.08, Math.sin(a) * 0.85]}>
              <mesh>
                <cylinderGeometry args={[0.024, 0.024, 0.14, 8]} />
                <meshStandardMaterial color="#fff6e0" roughness={0.4} />
              </mesh>
              <mesh position={[0, 0.09, 0]}>
                <sphereGeometry args={[0.028, 8, 8]} />
                <meshBasicMaterial color="#ffdf94" toneMapped={false} />
              </mesh>
            </group>
          );
        })}
        <pointLight position={[0, -0.2, 0]} color="#ffd594" intensity={5.2} distance={14} decay={1.6} />
      </group>

      {/* COZY BRASS CANDLE LANTERNS NEAR HEARTH & RUG */}
      {[
        [-1.95, 0, -2.25],
        [3.65, 0, -1.85],
        [-2.75, 0, 2.35],
      ].map(([lx, ly, lz], i) => (
        <group key={i} position={[lx, ly, lz]}>
          <mesh position={[0, 0.22, 0]} castShadow>
            <cylinderGeometry args={[0.13, 0.15, 0.44, 6]} />
            <meshStandardMaterial color="#b08b46" metalness={0.82} roughness={0.28} wireframe />
          </mesh>
          <mesh position={[0, 0.14, 0]}>
            <cylinderGeometry args={[0.055, 0.06, 0.22, 12]} />
            <meshStandardMaterial
              color="#fff4d2"
              emissive="#ffaa38"
              emissiveIntensity={1.6}
              roughness={0.4}
            />
          </mesh>
          <pointLight position={[0, 0.35, 0]} color="#ffb752" intensity={2.2} distance={4.8} decay={1.8} />
        </group>
      ))}

      {/* 3 COZY KNIT CHRISTMAS STOCKINGS & GLOWING MANTEL CANDLES ON THE FIREPLACE */}
      <group position={[-3.35, 0, -4.65]} rotation={[0, 0.24, 0]}>
        {[
          { x: -0.92, color: '#a81927' },
          { x: 0.0, color: '#1b5434' },
          { x: 0.92, color: '#a81927' },
        ].map((st, idx) => (
          <group key={idx} position={[st.x, 2.18, 0.76]}>
            {/* White faux-fur cuff */}
            <mesh position={[0, 0.16, 0]}>
              <boxGeometry args={[0.2, 0.1, 0.12]} />
              <meshStandardMaterial color="#f5efe2" roughness={0.95} />
            </mesh>
            {/* Stocking leg */}
            <mesh position={[0, -0.04, 0]}>
              <boxGeometry args={[0.17, 0.34, 0.09]} />
              <meshStandardMaterial color={st.color} roughness={0.88} />
            </mesh>
            {/* Stocking toe */}
            <mesh position={[0.06, -0.2, 0.02]}>
              <boxGeometry args={[0.22, 0.13, 0.095]} />
              <meshStandardMaterial color={st.color} roughness={0.88} />
            </mesh>
          </group>
        ))}

        {/* Warm Festive Candles & Mini Pine Sprig on Mantel Top */}
        {[
          { x: -1.15, h: 0.28 },
          { x: -0.96, h: 0.2 },
          { x: 1.12, h: 0.26 },
        ].map((c, idx) => (
          <group key={idx} position={[c.x, 2.57 + c.h / 2, 0.26]}>
            <mesh>
              <cylinderGeometry args={[0.042, 0.046, c.h, 12]} />
              <meshStandardMaterial color="#fbf2dc" roughness={0.42} />
            </mesh>
            <mesh position={[0, c.h / 2 + 0.03, 0]}>
              <sphereGeometry args={[0.022, 8, 8]} />
              <meshBasicMaterial color="#ffd066" toneMapped={false} />
            </mesh>
          </group>
        ))}

        {/* Mini Decorated Tabletop Christmas Tree on Right Side of Hearth */}
        <group position={[1.25, 0.22, 0.42]}>
          <mesh position={[0, 0.07, 0]}>
            <cylinderGeometry args={[0.09, 0.07, 0.14, 12]} />
            <meshStandardMaterial color="#8f1824" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.32, 0]}>
            <coneGeometry args={[0.22, 0.46, 12]} />
            <meshStandardMaterial color="#184a2d" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.56, 0]}>
            <coneGeometry args={[0.15, 0.34, 12]} />
            <meshStandardMaterial color="#1e5936" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.76, 0]}>
            <octahedronGeometry args={[0.055, 0]} />
            <meshBasicMaterial color="#ffe28a" toneMapped={false} />
          </mesh>
        </group>
      </group>

      {/* FRAMED HOLIDAY PHOTOS (D:\qr\nw tre + D:\qr\yvelaferi) HUNG CLEANLY WITH ZERO OVERLAP */}
      {[
        // Back wall (z=-5.46 clears wall paneling at -5.51; spaced cleanly between fireplace & curtains!)
        { id: 'nw-tree', pos: [-0.55, 3.65, -5.46] as [number, number, number], rotY: 0, tex: picTreeTex, src: './assets/room/room-tree.jpeg', title: 'ჩვენი ნაძვის ხე', w: 1.38, h: 1.04 },
        { id: 'nw-room-1', pos: [1.08, 3.65, -5.46] as [number, number, number], rotY: 0, tex: picRoom1Tex, src: './assets/room/room-1.jpg', title: 'საახალწლო ოთახი #1', w: 1.3, h: 0.98 },
        { id: 'gal-pic-1', pos: [6.75, 3.65, -5.46] as [number, number, number], rotY: 0, tex: galPic1, src: './assets/gallery/photo-1.jpg', title: 'მოგონება #1', w: 1.36, h: 1.02 },
        { id: 'gal-pic-2', pos: [6.75, 2.05, -5.46] as [number, number, number], rotY: 0, tex: galPic2, src: './assets/gallery/photo-2.jpg', title: 'მოგონება #2', w: 1.36, h: 1.02 },

        // Left wall gallery (x=-9.12 clears wall at -9.20)
        { id: 'nw-room-2', pos: [-9.12, 3.45, -0.35] as [number, number, number], rotY: Math.PI / 2, tex: picRoom2Tex, src: './assets/room/room-2.jpg', title: 'საახალწლო ოთახი #2', w: 1.52, h: 1.12 },
        { id: 'gal-pic-3', pos: [-9.12, 3.45, 1.75] as [number, number, number], rotY: Math.PI / 2, tex: galPic3, src: './assets/gallery/photo-3.jpg', title: 'მოგონება #3', w: 1.44, h: 1.08 },
        { id: 'gal-pic-4', pos: [-9.12, 3.45, 3.85] as [number, number, number], rotY: Math.PI / 2, tex: galPic4, src: './assets/gallery/photo-4.jpg', title: 'მოგონება #4', w: 1.44, h: 1.08 },
        { id: 'gal-pic-5', pos: [-9.12, 1.95, 1.75] as [number, number, number], rotY: Math.PI / 2, tex: galPic5, src: './assets/gallery/photo-5.jpg', title: 'მოგონება #5', w: 1.4, h: 1.04 },

        // Right wall gallery (x=9.12 clears wall at 9.20)
        { id: 'gal-pic-6', pos: [9.12, 3.45, 0.0] as [number, number, number], rotY: -Math.PI / 2, tex: galPic6, src: './assets/gallery/photo-6.jpg', title: 'მოგონება #6', w: 1.5, h: 1.12 },
        { id: 'gal-pic-7', pos: [9.12, 3.45, 2.15] as [number, number, number], rotY: -Math.PI / 2, tex: galPic7, src: './assets/gallery/photo-7.jpg', title: 'მოგონება #7', w: 1.44, h: 1.08 },
        { id: 'gal-pic-8', pos: [9.12, 3.45, 4.3] as [number, number, number], rotY: -Math.PI / 2, tex: galPic8, src: './assets/gallery/photo-8.jpg', title: 'მოგონება #8', w: 1.44, h: 1.08 },
      ].map((frame) => {
        const isHov = hoveredFrame === frame.id;
        return (
          <group
            key={frame.id}
            position={frame.pos}
            rotation={[0, frame.rotY, 0]}
            scale={isHov ? 1.03 : 1}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredFrame(frame.id);
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              setHoveredFrame((cur) => (cur === frame.id ? null : cur));
              document.body.style.cursor = 'auto';
            }}
            onClick={(e) => {
              e.stopPropagation();
              onSelectMedia?.({
                id: frame.id,
                type: 'image',
                src: frame.src,
                title: frame.title,
              });
            }}
          >
            {/* Gilded Brass Outer Frame */}
            <mesh castShadow>
              <boxGeometry args={[frame.w + 0.16, frame.h + 0.16, 0.06]} />
              <meshStandardMaterial
                color={isHov ? '#f0cf7b' : '#c9a252'}
                emissive={isHov ? '#c99636' : '#000000'}
                emissiveIntensity={isHov ? 0.3 : 0}
                metalness={0.82}
                roughness={0.26}
              />
            </mesh>
            {/* Warm Ivory Mat Border */}
            <mesh position={[0, 0, 0.032]}>
              <planeGeometry args={[frame.w + 0.05, frame.h + 0.05]} />
              <meshStandardMaterial color="#f4ece0" roughness={0.85} />
            </mesh>
            {/* Photo */}
            <mesh position={[0, 0, 0.036]}>
              <planeGeometry args={[frame.w, frame.h]} />
              <meshStandardMaterial map={frame.tex} roughness={0.42} metalness={0.05} />
            </mesh>
            {/* Subtle Brass Museum Picture Lamp on Top */}
            <mesh position={[0, frame.h / 2 + 0.14, 0.12]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.022, 0.022, 0.42, 12]} />
              <meshStandardMaterial
                color="#d4af5a"
                emissive="#ffcf78"
                emissiveIntensity={0.6}
                metalness={0.88}
                roughness={0.2}
              />
            </mesh>
          </group>
        );
      })}

      {/* 3 INTERACTIVE VIDEO FRAMES FROM D:\qr\yvelaferi (Clean clearance from curtains & fireplace!) */}
      <GalleryVideoFrame
        item={ROOM_GALLERY_ITEMS[0]}
        pos={[-0.62, 2.08, -5.46]}
        rotY={0}
        w={1.36}
        h={0.94}
        onSelectMedia={onSelectMedia}
      />
      <GalleryVideoFrame
        item={ROOM_GALLERY_ITEMS[1]}
        pos={[1.06, 2.08, -5.46]}
        rotY={0}
        w={1.36}
        h={0.94}
        onSelectMedia={onSelectMedia}
      />
      <GalleryVideoFrame
        item={ROOM_GALLERY_ITEMS[2]}
        pos={[-9.12, 3.35, -2.45]}
        rotY={Math.PI / 2}
        w={1.56}
        h={1.04}
        onSelectMedia={onSelectMedia}
      />

      {/* FESTIVE HOLIDAY ROOM DECOR: Evergreen Wreath with Ruby Bow, Ceiling Fairy Swag & Floor Lanterns */}
      {/* 1. Lush Holiday Wreath Above the Winter Window */}
      <group position={[3.8, 6.18, -5.44]}>
        <mesh>
          <torusGeometry args={[0.56, 0.14, 14, 36]} />
          <meshStandardMaterial color="#174d2c" roughness={0.78} />
        </mesh>
        {/* Big Ruby Velvet Bow at Top of Wreath */}
        <mesh position={[-0.14, 0.52, 0.14]} rotation={[0, 0, 0.35]}>
          <torusGeometry args={[0.14, 0.042, 10, 18]} />
          <meshStandardMaterial color="#a81826" roughness={0.55} />
        </mesh>
        <mesh position={[0.14, 0.52, 0.14]} rotation={[0, 0, -0.35]}>
          <torusGeometry args={[0.14, 0.042, 10, 18]} />
          <meshStandardMaterial color="#a81826" roughness={0.55} />
        </mesh>
        {/* Warm Micro-Lights Sparkling Around the Wreath */}
        {Array.from({ length: 12 }, (_, idx) => {
          const a = (idx / 12) * Math.PI * 2;
          return (
            <mesh key={idx} position={[Math.cos(a) * 0.56, Math.sin(a) * 0.56, 0.14]}>
              <sphereGeometry args={[0.025, 8, 8]} />
              <meshBasicMaterial color="#ffe099" toneMapped={false} />
            </mesh>
          );
        })}
      </group>

      {/* 2. Draped Warm Golden Fairy-Light Swag Across Upper Back Wall */}
      {Array.from({ length: 28 }, (_, idx) => {
        const t = idx / 27;
        const x = -8.4 + t * 16.8;
        const swag = -Math.abs(Math.sin(t * Math.PI * 4)) * 0.52;
        return (
          <mesh key={idx} position={[x, 7.85 + swag, -5.42]}>
            <sphereGeometry args={[0.03, 8, 8]} />
            <meshBasicMaterial color={idx % 2 === 0 ? '#ffe094' : '#ffbf66'} toneMapped={false} />
          </mesh>
        );
      })}

      {/* 3. Two Warm Glowing Brass Floor Candle Lanterns Near Hearth & Armchair */}
      {[
        [-1.65, 0, -3.55],
        [-3.45, 0, 0.95],
      ].map(([lx, ly, lz], idx) => (
        <group key={idx} position={[lx, ly, lz]}>
          <mesh position={[0, 0.03, 0]}>
            <boxGeometry args={[0.28, 0.06, 0.28]} />
            <meshStandardMaterial color="#2a221d" roughness={0.4} metalness={0.82} />
          </mesh>
          <mesh position={[0, 0.28, 0]}>
            <boxGeometry args={[0.24, 0.44, 0.24]} />
            <meshPhysicalMaterial
              color="#fff4db"
              roughness={0.1}
              transparent
              opacity={0.28}
              clearcoat={1}
            />
          </mesh>
          <mesh position={[0, 0.56, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[0.2, 0.16, 4]} />
            <meshStandardMaterial color="#2a221d" roughness={0.4} metalness={0.82} />
          </mesh>
          {/* Glowing Pillar Candle Inside Lantern */}
          <mesh position={[0, 0.17, 0]}>
            <cylinderGeometry args={[0.055, 0.058, 0.22, 14]} />
            <meshStandardMaterial color="#f6efe2" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.31, 0]} scale={[0.75, 1.6, 0.75]}>
            <sphereGeometry args={[0.028, 10, 10]} />
            <meshBasicMaterial color="#ffdb82" toneMapped={false} />
          </mesh>
          <pointLight position={[0, 0.34, 0]} color="#ffb85c" intensity={2.4} distance={4.5} decay={1.8} />
        </group>
      ))}

      {/* 🐱 COZY SLEEPING GINGER CAT CURLED UP BY THE FIREPLACE (Tap for playful stretch + Meow!) */}
      <group
        position={[-2.25, 0, -2.35]}
        rotation={[0, 0.65, 0]}
        onClick={(e) => {
          e.stopPropagation();
          catHopRef.current = 1.0;
          soundEngine.playCatMeow();
          onSecretDiscover?.('cat');
        }}
      >
        {/* Small Knit Cat Mat */}
        <mesh position={[0, 0.012, 0]}>
          <cylinderGeometry args={[0.42, 0.44, 0.024, 28]} />
          <meshStandardMaterial color="#8f2430" roughness={0.94} />
        </mesh>
        <group ref={catBodyRef} position={[0, 0.02, 0]}>
          {/* Curled Ginger Tabby Body */}
          <mesh position={[0, 0.12, 0]} scale={[1.15, 0.72, 0.92]} castShadow>
            <sphereGeometry args={[0.22, 20, 16]} />
            <meshStandardMaterial color="#d47a38" roughness={0.9} />
          </mesh>
          {/* Head */}
          <mesh position={[0.18, 0.16, 0.09]} castShadow>
            <sphereGeometry args={[0.115, 18, 16]} />
            <meshStandardMaterial color="#de8442" roughness={0.9} />
          </mesh>
          {/* Two Cute Pointed Ears */}
          <mesh position={[0.16, 0.27, 0.03]} rotation={[0.1, 0, 0.2]}>
            <coneGeometry args={[0.036, 0.075, 4]} />
            <meshStandardMaterial color="#c96b2c" roughness={0.9} />
          </mesh>
          <mesh position={[0.22, 0.27, 0.14]} rotation={[-0.1, 0, -0.2]}>
            <coneGeometry args={[0.036, 0.075, 4]} />
            <meshStandardMaterial color="#c96b2c" roughness={0.9} />
          </mesh>
          {/* Cute Pink Nose */}
          <mesh position={[0.29, 0.15, 0.11]}>
            <sphereGeometry args={[0.016, 8, 8]} />
            <meshStandardMaterial color="#f29aa8" roughness={0.5} />
          </mesh>
          {/* Gently Flicking Tail */}
          <mesh ref={catTailRef} position={[-0.22, 0.08, 0.12]} rotation={[0, 0.5, Math.PI / 2]}>
            <capsuleGeometry args={[0.028, 0.22, 6, 12]} />
            <meshStandardMaterial color="#c96b2c" roughness={0.9} />
          </mesh>
        </group>
      </group>
    </group>
  );
};
