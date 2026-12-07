import * as THREE from 'three';

/**
 * Custom GLSL Volumetric / Layered Flickering Fireplace Flame Shader.
 * Uses smooth 2D simplex-like FBM noise to produce organic, rising orange-gold
 * tongues of flame with hot pale-yellow core and soft transparent edges.
 */
export function createFireMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;

      void main() {
        vUv = uv;
        vec3 pos = position;
        // Organic horizontal flame sway stronger near the top tip
        float sway = sin(uTime * 5.2 + pos.y * 4.5 + pos.x * 3.0) * 0.08 * uv.y;
        float gust = cos(uTime * 8.4 + pos.y * 7.0) * 0.04 * uv.y;
        pos.x += sway + gust;
        pos.z += sin(uTime * 4.1 + pos.y * 3.8) * 0.04 * uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uIntensity;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.04;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        // Center horizontally (-1..1), vertical (0..1)
        vec2 uv = vUv;
        float x = (uv.x - 0.5) * 2.0;
        float y = uv.y;

        // Rising turbulent FBM coordinates
        vec2 q = vec2(x * 1.6, y * 2.6 - uTime * 2.35);
        float n = fbm(q + vec2(fbm(q * 1.4 + uTime * 0.4) * 0.65));

        // Tapered flame silhouette
        float width = mix(0.88, 0.08, pow(y, 0.78));
        float dist = abs(x) / max(width, 0.05);
        float shape = smoothstep(1.15, 0.12, dist + (n - 0.45) * 0.85);
        shape *= smoothstep(0.0, 0.14, y) * smoothstep(1.0, 0.35, y);

        // Temperature gradient: hot cream-white core -> golden amber -> deep crimson-orange tip
        float heat = clamp(shape * (1.25 - y * 0.65) + n * 0.25, 0.0, 1.0);
        vec3 colOuter = vec3(0.95, 0.22, 0.03);
        vec3 colMid   = vec3(1.0, 0.58, 0.12);
        vec3 colCore  = vec3(1.0, 0.94, 0.72);

        vec3 color = mix(colOuter, colMid, smoothstep(0.2, 0.6, heat));
        color = mix(color, colCore, smoothstep(0.62, 0.92, heat));

        float alpha = smoothstep(0.08, 0.55, shape) * 0.92;
        if (alpha < 0.01) discard;

        // Slight HDR boost on core so selective Bloom catches the fire softly
        gl_FragColor = vec4(color * (1.15 + heat * 0.65) * uIntensity, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}
