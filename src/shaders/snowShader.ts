import * as THREE from 'three';

/**
 * GPU-driven falling snow / ambient dust shader with depth parallax,
 * wind swirl, and soft circular bokeh falloff.
 */
export function createSnowMaterial(options?: {
  color?: string;
  opacity?: number;
  fallSpeed?: number;
  areaHeight?: number;
  windStrength?: number;
  pointSize?: number;
}): THREE.ShaderMaterial {
  const {
    color = '#eaf3ff',
    opacity = 0.82,
    fallSpeed = 0.65,
    areaHeight = 6.0,
    windStrength = 0.35,
    pointSize = 18.0,
  } = options ?? {};

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uFallSpeed: { value: fallSpeed },
      uAreaHeight: { value: areaHeight },
      uWind: { value: windStrength },
      uPointSize: { value: pointSize },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      attribute float aScale;
      attribute float aPhase;
      attribute float aSpeed;

      uniform float uTime;
      uniform float uFallSpeed;
      uniform float uAreaHeight;
      uniform float uWind;
      uniform float uPointSize;
      uniform float uPixelRatio;

      varying float vAlpha;

      void main() {
        vec3 pos = position;

        // Continuous wrap-around vertical fall completely on the GPU
        float h = uAreaHeight;
        float yOffset = mod(pos.y - uTime * uFallSpeed * aSpeed + h * 0.5, h) - h * 0.5;
        pos.y = yOffset;

        // Gentle wind sway
        pos.x += sin(uTime * 0.85 + aPhase + pos.y * 0.7) * uWind;
        pos.z += cos(uTime * 0.65 + aPhase * 1.3) * (uWind * 0.6);

        // Soft fade at top/bottom bounds
        float edgeFade = smoothstep(-h * 0.5, -h * 0.36, pos.y) * smoothstep(h * 0.5, h * 0.36, pos.y);
        vAlpha = edgeFade;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp((uPointSize * aScale * uPixelRatio) / max(-mvPosition.z, 0.5), 1.5, 42.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vAlpha;

      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        // Soft natural snowflake bokeh falloff
        float soft = pow(smoothstep(0.5, 0.05, d), 1.5);
        gl_FragColor = vec4(uColor, soft * uOpacity * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}
