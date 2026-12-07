import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { createSnowMaterial } from '../../shaders/snowShader';

function createParticleGeometry(count: number, width: number, height: number, depth: number) {
  const positions = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const phases = new Float32Array(count);
  const speeds = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * width;
    positions[i * 3 + 1] = (Math.random() - 0.5) * height;
    positions[i * 3 + 2] = (Math.random() - 0.5) * depth;
    scales[i] = 0.55 + Math.random() * 1.1;
    phases[i] = Math.random() * Math.PI * 2;
    speeds[i] = 0.65 + Math.random() * 0.7;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
  return geo;
}

export const SnowSystem: React.FC = () => {
  // Multi-layered falling snow visible through the tall winter window
  const windowSnowGeo = useMemo(() => createParticleGeometry(260, 2.4, 4.0, 0.35), []);
  const windowSnowMat = useMemo(
    () =>
      createSnowMaterial({
        color: '#e8f3ff',
        opacity: 0.88,
        fallSpeed: 0.72,
        areaHeight: 4.0,
        windStrength: 0.16,
        pointSize: 22.0,
      }),
    []
  );

  // Subtle floating warm indoor dust / cozy light motes
  const indoorMotesGeo = useMemo(() => createParticleGeometry(160, 8.5, 5.5, 7.0), []);
  const indoorMotesMat = useMemo(
    () =>
      createSnowMaterial({
        color: '#ffe8bd',
        opacity: 0.36,
        fallSpeed: 0.08,
        areaHeight: 5.5,
        windStrength: 0.25,
        pointSize: 14.0,
      }),
    []
  );

  useEffect(() => {
    return () => {
      windowSnowGeo.dispose();
      windowSnowMat.dispose();
      indoorMotesGeo.dispose();
      indoorMotesMat.dispose();
    };
  }, [windowSnowGeo, windowSnowMat, indoorMotesGeo, indoorMotesMat]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    windowSnowMat.uniforms.uTime.value = t;
    indoorMotesMat.uniforms.uTime.value = t;
  });

  return (
    <group>
      {/* Outdoor Snow Falling Right Beyond the Mullioned Window */}
      <points position={[3.65, 3.15, -4.22]} geometry={windowSnowGeo} material={windowSnowMat} />

      {/* Subtle Warm Indoor Floating Dust Motes */}
      <points position={[0, 3.0, 0]} geometry={indoorMotesGeo} material={indoorMotesMat} />
    </group>
  );
};
