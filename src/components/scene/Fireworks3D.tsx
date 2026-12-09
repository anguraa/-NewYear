import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { soundEngine } from '../../utils/soundEngine';

interface Fireworks3DProps {
  triggerSignal: number;
}

const BURST_COLORS = ['#ffd66b', '#ff4d6d', '#38e89e', '#6ec4ff', '#fff4d2', '#ff8c42'];

/**
 * Spectacular 6-burst 3D Fireworks Show soaring above the Christmas tree & snowy window!
 * Triggered whenever a visitor discovers all 3 secret room objects (Cat + Train + Moon).
 */
export const Fireworks3D: React.FC<Fireworks3DProps> = ({ triggerSignal }) => {
  const pointsRef = useRef<THREE.Points>(null);
  const lastSignalRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  const PARTICLES_PER_BURST = 90;
  const MAX_PARTICLES = PARTICLES_PER_BURST * 6;

  const sim = useMemo(() => {
    const pos = new Float32Array(MAX_PARTICLES * 3);
    const col = new Float32Array(MAX_PARTICLES * 3);
    const vel = new Float32Array(MAX_PARTICLES * 3);
    const life = new Float32Array(MAX_PARTICLES);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      pos[i * 3 + 1] = -999;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return { geo, pos, col, vel, life };
  }, [MAX_PARTICLES]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      sim.geo.dispose();
    };
  }, [sim]);

  useEffect(() => {
    if (triggerSignal === lastSignalRef.current) return;
    lastSignalRef.current = triggerSignal;
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];

    const burstCenters: Array<[number, number, number]> = [
      [0.5, 6.8, 2.2],
      [-2.4, 6.2, 0.4],
      [3.4, 6.5, 0.2],
      [0.6, 7.4, 1.5],
      [-1.5, 5.9, 3.4],
      [2.4, 6.9, 2.8],
    ];

    burstCenters.forEach((center, burstIdx) => {
      const id = window.setTimeout(() => {
        soundEngine.playFireworkBurst();
        const baseColor = new THREE.Color(BURST_COLORS[burstIdx % BURST_COLORS.length]);
        const start = burstIdx * PARTICLES_PER_BURST;
        for (let i = 0; i < PARTICLES_PER_BURST; i++) {
          const idx = start + i;
          const i3 = idx * 3;
          sim.pos[i3] = center[0];
          sim.pos[i3 + 1] = center[1];
          sim.pos[i3 + 2] = center[2];

          const theta = Math.random() * Math.PI * 2;
          const phi = Math.acos(2 * Math.random() - 1);
          const speed = 1.6 + Math.random() * 2.8;
          sim.vel[i3] = Math.sin(phi) * Math.cos(theta) * speed;
          sim.vel[i3 + 1] = Math.cos(phi) * speed + 0.85;
          sim.vel[i3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;

          const c = baseColor.clone().offsetHSL((Math.random() - 0.5) * 0.06, 0, (Math.random() - 0.5) * 0.12);
          sim.col[i3] = c.r * 1.6;
          sim.col[i3 + 1] = c.g * 1.6;
          sim.col[i3 + 2] = c.b * 1.6;
          sim.life[idx] = 1.45 + Math.random() * 0.85;
        }
        sim.geo.attributes.position.needsUpdate = true;
        sim.geo.attributes.color.needsUpdate = true;
      }, burstIdx * 420);
      timersRef.current.push(id);
    });
  }, [triggerSignal, sim, PARTICLES_PER_BURST]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    let active = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (sim.life[i] > 0) {
        active = true;
        sim.life[i] -= dt;
        const i3 = i * 3;
        sim.pos[i3] += sim.vel[i3] * dt;
        sim.pos[i3 + 1] += sim.vel[i3 + 1] * dt;
        sim.pos[i3 + 2] += sim.vel[i3 + 2] * dt;
        sim.vel[i3] *= 0.965;
        sim.vel[i3 + 1] = sim.vel[i3 + 1] * 0.965 - 2.4 * dt;
        sim.vel[i3 + 2] *= 0.965;
        if (sim.life[i] <= 0 || sim.pos[i3 + 1] < 0.2) {
          sim.pos[i3 + 1] = -999;
        }
      }
    }
    if (active) {
      sim.geo.attributes.position.needsUpdate = true;
    }
  });

  return (
    <points ref={pointsRef} geometry={sim.geo} frustumCulled={false}>
      <pointsMaterial
        size={0.14}
        vertexColors
        transparent
        opacity={0.95}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </points>
  );
};
