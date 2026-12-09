import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { TREE_DIMS } from '../../data/ornamentConfig';
import { soundEngine } from '../../utils/soundEngine';

/**
 * Refined vintage crimson, emerald & brass holiday steam train gliding smoothly
 * around a circular brass track at the base of the Christmas tree:
 * - Rotating spoked brass/crimson wheels
 * - Front cowcatcher, brass steam dome, miniature wreath with red bow & glowing headlight
 * - Illuminated cab & passenger windows, festive gift car & puffing steam clouds
 */
interface HolidayTrainProps {
  onSecretTap?: () => void;
}

export const HolidayTrain: React.FC<HolidayTrainProps> = ({ onSecretTap }) => {
  const { treePosition } = TREE_DIMS;
  const trainGroupRef = useRef<THREE.Group>(null);
  const car1Ref = useRef<THREE.Group>(null);
  const car2Ref = useRef<THREE.Group>(null);
  const wheelRefs = useRef<Array<THREE.Mesh | null>>([]);
  const steamRefs = useRef<Array<THREE.Mesh | null>>([]);
  const speedBoostRef = useRef(0);

  const TRACK_RADIUS = 2.52;

  const sleepers = useMemo(() => {
    const count = 56;
    return Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2;
      return {
        pos: [Math.cos(a) * TRACK_RADIUS, 0.032, Math.sin(a) * TRACK_RADIUS] as [number, number, number],
        rotY: -a,
      };
    });
  }, []);

  const angleRef = useRef(0.6);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();

    if (speedBoostRef.current > 0) {
      speedBoostRef.current = Math.max(0, speedBoostRef.current - dt * 0.55);
    }

    const angularSpeed = 0.23 + speedBoostRef.current * 0.45;
    angleRef.current -= angularSpeed * dt;

    const placeOnTrack = (ref: React.RefObject<THREE.Group>, angleOffset: number) => {
      if (!ref.current) return;
      const a = angleRef.current + angleOffset;
      ref.current.position.set(Math.cos(a) * TRACK_RADIUS, 0.048, Math.sin(a) * TRACK_RADIUS);
      ref.current.rotation.y = -a;
      ref.current.position.y = 0.048 + Math.abs(Math.sin(t * 9.5 + angleOffset * 8)) * 0.0035;
    };

    placeOnTrack(trainGroupRef, 0);
    placeOnTrack(car1Ref, 0.245);
    placeOnTrack(car2Ref, 0.47);

    // Rotate all train wheels proportionally to track speed
    const wheelSpin = angularSpeed * TRACK_RADIUS * 14 * dt;
    wheelRefs.current.forEach((w) => {
      if (w) w.rotation.x += wheelSpin;
    });

    // Soft rising steam puffs from the brass-rimmed smokestack
    steamRefs.current.forEach((puff, idx) => {
      if (!puff) return;
      const phase = (t * 1.1 + idx * 0.25) % 1;
      puff.position.set(0, 0.34 + phase * 0.48, 0.14 - phase * 0.22);
      const sc = 0.42 + phase * 1.45;
      puff.scale.setScalar(sc);
      (puff.material as THREE.MeshStandardMaterial).opacity = Math.sin(phase * Math.PI) * 0.38;
    });
  });

  const handleTrainTap = () => {
    speedBoostRef.current = 1.0;
    soundEngine.playCrystalChime();
    onSecretTap?.();
  };

  let wheelIdx = 0;
  const regWheel = (el: THREE.Mesh | null) => {
    wheelRefs.current[wheelIdx++] = el;
  };

  return (
    <group position={treePosition}>
      {/* Circular Polished Brass Rails */}
      <mesh position={[0, 0.042, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[TRACK_RADIUS - 0.058, 0.0085, 10, 112]} />
        <meshStandardMaterial color="#e0bc6a" roughness={0.22} metalness={0.94} />
      </mesh>
      <mesh position={[0, 0.042, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[TRACK_RADIUS + 0.058, 0.0085, 10, 112]} />
        <meshStandardMaterial color="#e0bc6a" roughness={0.22} metalness={0.94} />
      </mesh>

      {/* Dark Walnut Railroad Sleepers */}
      {sleepers.map((s, i) => (
        <mesh key={i} position={s.pos} rotation={[0, s.rotY, 0]}>
          <boxGeometry args={[0.18, 0.012, 0.032]} />
          <meshStandardMaterial color="#3b2416" roughness={0.85} />
        </mesh>
      ))}

      {/* LOCOMOTIVE (Tap for joyful speed boost + chime!) */}
      <group
        ref={trainGroupRef}
        onClick={(e) => {
          e.stopPropagation();
          handleTrainTap();
        }}
      >
        {/* Heavy Matte-Black Frame Chassis */}
        <mesh position={[0, 0.068, 0]} castShadow>
          <boxGeometry args={[0.165, 0.048, 0.44]} />
          <meshStandardMaterial color="#191615" roughness={0.45} metalness={0.68} />
        </mesh>

        {/* Front Brass Cowcatcher (Plough) */}
        <mesh position={[0, 0.055, 0.245]} rotation={[0.45, Math.PI / 4, 0]}>
          <coneGeometry args={[0.095, 0.11, 4]} />
          <meshStandardMaterial color="#d9b462" roughness={0.26} metalness={0.9} />
        </mesh>

        {/* Glossy Crimson Cylindrical Boiler */}
        <mesh position={[0, 0.155, 0.06]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.076, 0.076, 0.28, 24]} />
          <meshPhysicalMaterial color="#961622" roughness={0.18} metalness={0.45} clearcoat={1} />
        </mesh>

        {/* 3 Polished Brass Boiler Rings */}
        {[0.0, 0.08, 0.16].map((bz, idx) => (
          <mesh key={idx} position={[0, 0.155, bz]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.079, 0.079, 0.016, 24]} />
            <meshStandardMaterial color="#ebc874" roughness={0.2} metalness={0.95} />
          </mesh>
        ))}

        {/* Brass Steam Dome & Festive Bell */}
        <mesh position={[0, 0.24, 0.03]}>
          <sphereGeometry args={[0.036, 16, 16]} />
          <meshStandardMaterial color="#ebc874" roughness={0.18} metalness={0.95} />
        </mesh>

        {/* Miniature Evergreen Christmas Wreath + Red Bow on Front of Boiler! */}
        <mesh position={[0, 0.155, 0.204]}>
          <torusGeometry args={[0.056, 0.014, 10, 24]} />
          <meshStandardMaterial color="#18522d" roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.205, 0.214]}>
          <sphereGeometry args={[0.016, 10, 10]} />
          <meshStandardMaterial color="#d42030" roughness={0.4} />
        </mesh>

        {/* Warm Glowing Headlight */}
        <mesh position={[0, 0.155, 0.206]}>
          <sphereGeometry args={[0.026, 14, 14]} />
          <meshBasicMaterial color="#ffe8a8" toneMapped={false} />
        </mesh>
        <pointLight position={[0, 0.16, 0.3]} color="#ffd482" intensity={1.8} distance={2.5} decay={2} />

        {/* Flared Smokestack with Brass Rim */}
        <mesh position={[0, 0.26, 0.15]}>
          <cylinderGeometry args={[0.032, 0.02, 0.12, 16]} />
          <meshStandardMaterial color="#1e1a19" roughness={0.38} metalness={0.75} />
        </mesh>
        <mesh position={[0, 0.318, 0.15]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.032, 0.006, 8, 18]} />
          <meshStandardMaterial color="#ebc874" roughness={0.2} metalness={0.95} />
        </mesh>

        {/* Brass Boiler Handrails Along Both Sides */}
        {[-0.082, 0.082].map((hx, idx) => (
          <mesh key={idx} position={[hx, 0.175, 0.06]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.0045, 0.0045, 0.28, 8]} />
            <meshStandardMaterial color="#ebc874" roughness={0.2} metalness={0.95} />
          </mesh>
        ))}

        {/* Horizontal Brass Connecting Side Rods Across Driving Wheels */}
        {[-0.098, 0.098].map((rx, idx) => (
          <mesh key={idx} position={[rx, 0.048, -0.075]}>
            <boxGeometry args={[0.008, 0.012, 0.18]} />
            <meshStandardMaterial color="#e6c36c" roughness={0.22} metalness={0.94} />
          </mesh>
        ))}

        {/* Brass Rear Coupler Bar */}
        <mesh position={[0, 0.068, -0.25]}>
          <boxGeometry args={[0.025, 0.018, 0.09]} />
          <meshStandardMaterial color="#d4a64a" roughness={0.28} metalness={0.9} />
        </mesh>

        {/* Engineer Cab with Warm Illuminated Windows & Curved Brass Roof */}
        <mesh position={[0, 0.18, -0.13]} castShadow>
          <boxGeometry args={[0.17, 0.2, 0.16]} />
          <meshPhysicalMaterial color="#841420" roughness={0.22} metalness={0.38} clearcoat={0.8} />
        </mesh>
        <mesh position={[0, 0.205, -0.13]}>
          <boxGeometry args={[0.176, 0.075, 0.09]} />
          <meshBasicMaterial color="#ffe196" toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.292, -0.13]} rotation={[Math.PI / 2, 0, 0]} scale={[1.15, 1, 0.38]}>
          <cylinderGeometry args={[0.095, 0.095, 0.19, 18]} />
          <meshStandardMaterial color="#e5c16c" roughness={0.22} metalness={0.92} />
        </mesh>

        {/* 6 Rotating Brass-Rimmed Crimson Wheels */}
        {[
          [-0.088, 0.042, 0.12, 0.04],
          [0.088, 0.042, 0.12, 0.04],
          [-0.088, 0.048, -0.01, 0.048],
          [0.088, 0.048, -0.01, 0.048],
          [-0.088, 0.048, -0.14, 0.048],
          [0.088, 0.048, -0.14, 0.048],
        ].map(([wx, wy, wz, wr], idx) => (
          <mesh
            key={idx}
            ref={regWheel}
            position={[wx, wy, wz]}
            rotation={[0, 0, Math.PI / 2]}
          >
            <cylinderGeometry args={[wr, wr, 0.018, 16]} />
            <meshStandardMaterial color="#d4a64a" roughness={0.26} metalness={0.88} />
          </mesh>
        ))}

        {/* Rising Steam Puffs */}
        {[0, 1, 2, 3].map((idx) => (
          <mesh
            key={idx}
            ref={(el) => {
              steamRefs.current[idx] = el;
            }}
            position={[0, 0.36, 0.15]}
          >
            <sphereGeometry args={[0.042, 10, 10]} />
            <meshStandardMaterial color="#f8f4ec" transparent opacity={0.35} roughness={1} depthWrite={false} />
          </mesh>
        ))}
      </group>

      {/* CAR 1: Emerald Holiday Gift Flatcar Loaded with Mini Wrapped Presents */}
      <group
        ref={car1Ref}
        onClick={(e) => {
          e.stopPropagation();
          handleTrainTap();
        }}
      >
        <mesh position={[0, 0.095, 0]} castShadow>
          <boxGeometry args={[0.158, 0.095, 0.32]} />
          <meshPhysicalMaterial color="#164a32" roughness={0.24} metalness={0.35} clearcoat={0.7} />
        </mesh>
        {/* Brass Trim Rail */}
        <mesh position={[0, 0.148, 0]}>
          <boxGeometry args={[0.164, 0.014, 0.326]} />
          <meshStandardMaterial color="#e5c16c" roughness={0.22} metalness={0.92} />
        </mesh>
        {/* Mini Wrapped Presents Stacked Inside */}
        <mesh position={[-0.025, 0.19, 0.06]} rotation={[0, 0.25, 0]}>
          <boxGeometry args={[0.085, 0.085, 0.085]} />
          <meshStandardMaterial color="#b81d2c" roughness={0.35} />
        </mesh>
        <mesh position={[0.028, 0.185, -0.055]} rotation={[0, -0.3, 0]}>
          <boxGeometry args={[0.08, 0.075, 0.09]} />
          <meshStandardMaterial color="#e6c06c" roughness={0.26} metalness={0.75} />
        </mesh>
        <mesh position={[0.01, 0.25, 0.02]} rotation={[0, 0.5, 0]}>
          <boxGeometry args={[0.06, 0.055, 0.06]} />
          <meshStandardMaterial color="#f2eadc" roughness={0.45} />
        </mesh>
        {/* Rotating Wheels */}
        {[
          [-0.084, 0.038, 0.1],
          [0.084, 0.038, 0.1],
          [-0.084, 0.038, -0.1],
          [0.084, 0.038, -0.1],
        ].map(([wx, wy, wz], idx) => (
          <mesh key={idx} ref={regWheel} position={[wx, wy, wz]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.036, 0.036, 0.016, 14]} />
            <meshStandardMaterial color="#d4a64a" roughness={0.28} metalness={0.88} />
          </mesh>
        ))}
      </group>

      {/* CAR 2: Illuminated Luxury Crimson Passenger Caboose */}
      <group
        ref={car2Ref}
        onClick={(e) => {
          e.stopPropagation();
          handleTrainTap();
        }}
      >
        <mesh position={[0, 0.135, 0]} castShadow>
          <boxGeometry args={[0.16, 0.155, 0.32]} />
          <meshPhysicalMaterial color="#8f1824" roughness={0.22} metalness={0.38} clearcoat={0.85} />
        </mesh>
        <mesh position={[0, 0.22, 0]}>
          <boxGeometry args={[0.184, 0.024, 0.35]} />
          <meshStandardMaterial color="#e5c16c" roughness={0.22} metalness={0.9} />
        </mesh>
        {/* Warm Glowing Panoramic Windows */}
        {[-0.08, 0.0, 0.08].map((wz, idx) => (
          <mesh key={idx} position={[0, 0.15, wz]}>
            <boxGeometry args={[0.166, 0.058, 0.052]} />
            <meshBasicMaterial color="#ffe298" toneMapped={false} />
          </mesh>
        ))}
        {/* Rotating Wheels */}
        {[
          [-0.084, 0.038, 0.1],
          [0.084, 0.038, 0.1],
          [-0.084, 0.038, -0.1],
          [0.084, 0.038, -0.1],
        ].map(([wx, wy, wz], idx) => (
          <mesh key={idx} ref={regWheel} position={[wx, wy, wz]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.036, 0.036, 0.016, 14]} />
            <meshStandardMaterial color="#d4a64a" roughness={0.28} metalness={0.88} />
          </mesh>
        ))}
      </group>
    </group>
  );
};
