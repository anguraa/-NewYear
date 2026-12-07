import * as THREE from 'three';

/**
 * Custom GLSL staggered warm incandescent fairy-light twinkle shader for InstancedMesh.
 * Gentle asynchronous breathing (HDR emissive peaks > 1.05 trigger selective Bloom softly).
 */
export function createTwinkleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWarmth: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aSpeed;
      attribute vec3 aBulbColor;

      varying vec3 vColor;
      varying float vPulse;

      uniform float uTime;

      void main() {
        vColor = aBulbColor;
        // Smooth incandescent breathing (never harsh strobe)
        float wave = 0.5 + 0.5 * sin(uTime * aSpeed + aPhase);
        vPulse = 0.72 + pow(wave, 1.8) * 0.95;

        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vPulse;
      uniform float uWarmth;

      void main() {
        // HDR intensity > 1.05 allows selective Bloom to create cozy filament halation
        vec3 col = vColor * vPulse * 1.45 * uWarmth;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    toneMapped: false,
  });
}
