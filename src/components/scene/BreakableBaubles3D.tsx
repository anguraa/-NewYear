import React, { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { BREAKABLE_ORNAMENTS } from '../../data/holidayData';
import { TREE_DIMS } from '../../data/ornamentConfig';
import { audioEngine } from '../../lib/audioEngine';

interface BreakableBaubles3DProps {
  brokenIds: string[];
  onBreak: (id: string) => void;
}

interface ShardData {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
}

const SingleBreakableBauble: React.FC<{
  id: string;
  yPercent: number;
  angle: number;
  color: string;
  isBroken: boolean;
  onBreak: (id: string) => void;
}> = ({ id, yPercent, angle, color, isBroken, onBreak }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const shardsGroupRef = useRef<THREE.Group>(null);
  const [taps, setTaps] = useState(0);
  const [falling, setFalling] = useState(false);
  const [shattered, setShattered] = useState(false);
  const vyRef = useRef(0);
  const wobbleRef = useRef(0);
  const shardLifeRef = useRef(1.3);

  const anchor = useMemo(() => {
    const f = Math.max(0.12, Math.min(0.76, (74 - yPercent) / 46));
    const y = TREE_DIMS.baseY + 0.35 + f * (TREE_DIMS.treeHeight - TREE_DIMS.baseY - 0.85);
    const profile = Math.pow(1 - f, 0.86);
    const r = TREE_DIMS.maxRadius * profile * 1.1 + 0.22;
    return new THREE.Vector3(
      TREE_DIMS.treePosition[0] + Math.cos(angle) * r,
      y,
      TREE_DIMS.treePosition[2] + Math.sin(angle) * r
    );
  }, [yPercent, angle]);

  const shards = useMemo<ShardData[]>(
    () =>
      Array.from({ length: 16 }, () => ({
        pos: new THREE.Vector3(0, 0, 0),
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 3.2,
          1.3 + Math.random() * 2.2,
          (Math.random() - 0.5) * 3.2
        ),
        rot: new THREE.Euler(Math.random() * 3, Math.random() * 3, 0),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10
        ),
      })),
    []
  );

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta);

    if (wobbleRef.current > 0 && meshRef.current && !falling) {
      wobbleRef.current = Math.max(0, wobbleRef.current - dt * 3.5);
      meshRef.current.rotation.z = Math.sin(wobbleRef.current * 28) * 0.28 * wobbleRef.current;
    }

    if (falling && meshRef.current && !shattered) {
      vyRef.current -= 9.8 * dt;
      meshRef.current.position.y += vyRef.current * dt;
      if (meshRef.current.position.y <= 0.14) {
        meshRef.current.position.y = 0.14;
        setShattered(true);
        audioEngine.playGlassShatter();
        onBreak(id);
      }
    }

    if (shattered && shardsGroupRef.current && shardLifeRef.current > 0) {
      shardLifeRef.current = Math.max(0, shardLifeRef.current - dt);
      shardsGroupRef.current.children.forEach((child, idx) => {
        const s = shards[idx];
        s.vel.y -= 9.2 * dt;
        child.position.x += s.vel.x * dt;
        child.position.y = Math.max(0.02, child.position.y + s.vel.y * dt);
        child.position.z += s.vel.z * dt;
        child.rotation.x += s.rotVel.x * dt;
        child.rotation.y += s.rotVel.y * dt;
        const sc = Math.max(0.01, shardLifeRef.current);
        child.scale.setScalar(sc);
      });
    }
  });

  if (isBroken && !shattered) return null;

  return (
    <group>
      {!shattered && (
        <mesh
          ref={meshRef}
          position={[anchor.x, anchor.y, anchor.z]}
          castShadow
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (falling) return;
            const next = taps + 1;
            setTaps(next);
            wobbleRef.current = 1;
            if (next < 3) {
              audioEngine.playClink();
            } else {
              vyRef.current = 0.4;
              setFalling(true);
            }
          }}
        >
          <sphereGeometry args={[0.125, 24, 24]} />
          <meshStandardMaterial
            color={color}
            metalness={0.78}
            roughness={taps === 0 ? 0.14 : taps === 1 ? 0.28 : 0.45}
            emissive={taps > 0 ? '#ffffff' : '#000000'}
            emissiveIntensity={taps * 0.12}
          />
        </mesh>
      )}

      {shattered && shardLifeRef.current > 0 && (
        <group ref={shardsGroupRef} position={[anchor.x, 0.14, anchor.z]}>
          {shards.map((_, i) => (
            <mesh key={i}>
              <tetrahedronGeometry args={[0.045, 0]} />
              <meshStandardMaterial
                color={i % 2 === 0 ? color : '#fff3c4'}
                metalness={0.85}
                roughness={0.15}
              />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
};

export const BreakableBaubles3D: React.FC<BreakableBaubles3DProps> = ({
  brokenIds,
  onBreak,
}) => {
  return (
    <group>
      {BREAKABLE_ORNAMENTS.map((orn) => (
        <SingleBreakableBauble
          key={orn.id}
          id={orn.id}
          yPercent={orn.y}
          angle={orn.angle}
          color={orn.color}
          isBroken={brokenIds.includes(orn.id)}
          onBreak={onBreak}
        />
      ))}
    </group>
  );
};
