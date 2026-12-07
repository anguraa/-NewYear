import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { TREE_DIMS } from '../../data/ornamentConfig';
import { soundEngine } from '../../utils/soundEngine';

/**
 * Animated vintage crimson & brass holiday steam train gliding gently around
 * a circular brass track at the base of the Christmas tree, complete with
 * a warm glowing headlight, rotating wheels, and rising steam puffs!
 */
export const HolidayTrain: React.FC = () => {
  const { treePosition } = TREE_DIMS;
  const trainGroupRef = useRef<THREE.Group>(null);
  const car1Ref = useRef<THREE.Group>(null);
  const car2Ref = useRef<THREE.Group>(null);
  const steamRefs = useRef<Array<THREE.Mesh | null>>([]);
  const speedBoostRef = useRef(0);

  const TRACK_RADIUS = 2.48;

  // Railroad wooden sleepers around the circular track
  const sleepers = useMemo(() => {
    const count = 48;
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

    const angularSpeed = 0.24 + speedBoostRef.current * 0.45;
    angleRef.current -= angularSpeed * dt;

    const placeOnTrack = (ref: React.RefObject<THREE.Group>, angleOffset: number) => {
      if (!ref.current) return;
      const a = angleRef.current + angleOffset;
      ref.current.position.set(Math.cos(a) * TRACK_RADIUS, 0.045, Math.sin(a) * TRACK_RADIUS);
      // Tangent direction along clockwise track
      ref.current.rotation.y = -a;
      // Tiny playful chug bounce
      ref.current.position.y = 0.045 + Math.abs(Math.sin(t * 10 + angleOffset * 8)) * 0.004;
    };

    placeOnTrack(trainGroupRef, 0);
    placeOnTrack(car1Ref, 0.24);
    placeOnTrack(car2Ref, 0.46);

    // Rising puffing steam clouds from the smokestack
    steamRefs.current.forEach((puff, idx) => {
      if (!puff) return;
      const phase = (t * 1.15 + idx * 0.33) % 1;
      puff.position.set(0, 0.32 + phase * 0.45, -0.1 + phase * 0.16);
      const sc = 0.45 + phase * 1.35;
      puff.scale.setScalar(sc);
      (puff.material as THREE.MeshStandardMaterial).opacity = Math.sin(phase * Math.PI) * 0.42;
    });
  });

  const handleTrainTap = () => {
    speedBoostRef.current = 1.0;
    soundEngine.playCrystalChime();
  };

  return (
    <group position={treePosition}>
      {/* Circular Brass Rails */}
      <mesh position={[0, 0.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[TRACK_RADIUS - 0.055, 0.008, 8, 96]} />
        <meshStandardMaterial color="#d8b566" roughness={0.28} metalness={0.9} />
      </mesh>
      <mesh position={[0, 0.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[TRACK_RADIUS + 0.055, 0.008, 8, 96]} />
        <meshStandardMaterial color="#d8b566" roughness={0.28} metalness={0.9} />
      </mesh>

      {/* Dark Oak Railroad Ties */}
      {sleepers.map((s, i) => (
        <mesh key={i} position={s.pos} rotation={[0, s.rotY, 0]}>
          <boxGeometry args={[0.17, 0.012, 0.032]} />
          <meshStandardMaterial color="#3b2517" roughness={0.85} />
        </mesh>
      ))}

      {/* Vintage Crimson & Brass Steam Locomotive (Tap for joyful speed boost + chime!) */}
      <group ref={trainGroupRef} onClick={(e) => { e.stopPropagation(); handleTrainTap(); }}>
        {/* Chassis */}
        <mesh position={[0, 0.06, 0]} castShadow>
          <boxGeometry args={[0.16, 0.05, 0.42]} />
          <meshStandardMaterial color="#1d1a19" roughness={0.5} metalness={0.6} />
        </mesh>
        {/* Boiler */}
        <mesh position={[0, 0.145, 0.06]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.072, 0.072, 0.26, 18]} />
          <meshStandardMaterial color="#8f1824" roughness={0.25} metalness={0.45} />
        </mesh>
        {/* Brass Boiler Bands */}
        <mesh position={[0, 0.145, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.076, 0.076, 0.022, 18]} />
          <meshStandardMaterial color="#e6c370" roughness={0.22} metalness={0.92} />
        </mesh>
        {/* Cab */}
        <mesh position={[0, 0.17, -0.12]} castShadow>
          <boxGeometry args={[0.165, 0.19, 0.15]} />
          <meshStandardMaterial color="#7d1520" roughness={0.3} metalness={0.35} />
        </mesh>
        {/* Cab Roof */}
        <mesh position={[0, 0.275, -0.12]}>
          <boxGeometry args={[0.19, 0.025, 0.18]} />
          <meshStandardMaterial color="#e0be6e" roughness={0.25} metalness={0.88} />
        </mesh>
        {/* Smokestack */}
        <mesh position={[0, 0.25, 0.14]}>
          <cylinderGeometry args={[0.028, 0.02, 0.11, 12]} />
          <meshStandardMaterial color="#221e1d" roughness={0.4} metalness={0.7} />
        </mesh>
        {/* Warm Glowing Brass Headlight */}
        <mesh position={[0, 0.15, 0.195]}>
          <sphereGeometry args={[0.028, 12, 12]} />
          <meshBasicMaterial color="#ffe5a0" toneMapped={false} />
        </mesh>
        <pointLight position={[0, 0.16, 0.28]} color="#ffd482" intensity={1.6} distance={2.2} decay={2} />

        {/* Rising Steam Puffs */}
        {[0, 1, 2].map((idx) => (
          <mesh
            key={idx}
            ref={(el) => {
              steamRefs.current[idx] = el;
            }}
            position={[0, 0.35, 0.14]}
          >
            <sphereGeometry args={[0.045, 10, 10]} />
            <meshStandardMaterial color="#f5f0e8" transparent opacity={0.35} roughness={1} depthWrite={false} />
          </mesh>
        ))}
      </group>

      {/* Car 1: Evergreen & Gold Coal / Gift Tender */}
      <group ref={car1Ref} onClick={(e) => { e.stopPropagation(); handleTrainTap(); }}>
        <mesh position={[0, 0.11, 0]} castShadow>
          <boxGeometry args={[0.15, 0.12, 0.3]} />
          <meshStandardMaterial color="#184732" roughness={0.32} metalness={0.35} />
        </mesh>
        {/* Mini Golden Gift Inside Car */}
        <mesh position={[0, 0.19, 0]}>
          <boxGeometry args={[0.1, 0.09, 0.12]} />
          <meshStandardMaterial color="#e6c06c" roughness={0.3} metalness={0.75} />
        </mesh>
      </group>

      {/* Car 2: Cozy Illuminated Passenger Caboose */}
      <group ref={car2Ref} onClick={(e) => { e.stopPropagation(); handleTrainTap(); }}>
        <mesh position={[0, 0.13, 0]} castShadow>
          <boxGeometry args={[0.155, 0.15, 0.3]} />
          <meshStandardMaterial color="#8f1824" roughness={0.3} metalness={0.35} />
        </mesh>
        <mesh position={[0, 0.215, 0]}>
          <boxGeometry args={[0.175, 0.022, 0.33]} />
          <meshStandardMaterial color="#e0be6e" roughness={0.25} metalness={0.85} />
        </mesh>
        {/* Warm Glowing Cabin Windows */}
        <mesh position={[0.08, 0.14, 0]}>
          <planeGeometry args={[0.001, 0.06]} />
          <meshBasicMaterial color="#ffe49e" toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.14, 0]}>
          <boxGeometry args={[0.162, 0.055, 0.18]} />
          <meshBasicMaterial color="#ffdf94" toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
};
