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
        // Vivid, magical asynchronous Christmas fairy-light twinkle + sparkle flash
        float slowWave = 0.5 + 0.5 * sin(uTime * aSpeed * 1.45 + aPhase);
        float sparkle = pow(0.5 + 0.5 * sin(uTime * (aSpeed * 3.1 + 1.4) + aPhase * 2.3), 6.0);
        vPulse = 0.42 + pow(slowWave, 1.5) * 1.15 + sparkle * 1.15;

        // Subtle bulb shimmer scale boost during bright sparkle peaks
        float scaleBoost = 1.0 + sparkle * 0.28;
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position * scaleBoost, 1.0);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vPulse;
      uniform float uWarmth;

      void main() {
        // Rich HDR glow for festive incandescent halation & twinkling sparkle
        vec3 col = vColor * vPulse * 1.95 * uWarmth;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    toneMapped: false,
  });
}
