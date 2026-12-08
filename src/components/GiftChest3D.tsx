import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface GiftChest3DProps {
  boxColor: string;
  ribbonColor: string;
  phase: 'closed' | 'tapping' | 'opening' | 'open';
  tapProgress?: number; // 0..1 glow/lid peek buildup across 3-4 taps
  tapPulse?: number; // increments on every user tap to trigger physical 3D jolt
  onClick?: () => void;
}

/**
 * Real Three.js 3D Hinged Gift Box / Luxury Holiday Chest:
 * - Reacts to every user tap with a tactile 3D jolt, lid peek & leaking golden light
 * - On final tap: back-hinged 3D lid swings open dramatically & blazing golden light pours upward
 */
export const GiftChest3D: React.FC<GiftChest3DProps> = ({
  boxColor,
  ribbonColor,
  phase,
  tapProgress = 0,
  tapPulse = 0,
  onClick,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const tapProgressRef = useRef(tapProgress);
  tapProgressRef.current = tapProgress;
  const joltRef = useRef(0);
  const prevPulseRef = useRef(tapPulse);

  useEffect(() => {
    if (tapPulse !== prevPulseRef.current) {
      prevPulseRef.current = tapPulse;
      joltRef.current = 1.0;
    }
  }, [tapPulse]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 320;
    const height = container.clientHeight || 260;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 50);
    camera.position.set(2.2, 2.05, 3.6);
    camera.lookAt(0, 0.45, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    container.appendChild(renderer.domElement);

    // Lighting
    scene.add(new THREE.AmbientLight(0xdff5e8, 0.7));
    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.9);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x88ffd2, 0.75);
    rimLight.position.set(-4, 3, -3);
    scene.add(rimLight);

    // Radiant Golden Inner Light inside the chest (flares up when lid opens!)
    const innerLight = new THREE.PointLight(0xffe082, 0.2, 7.5);
    innerLight.position.set(0, 0.52, 0);
    scene.add(innerLight);

    // Master Chest Group
    const chestGroup = new THREE.Group();
    scene.add(chestGroup);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(boxColor),
      roughness: 0.34,
      metalness: 0.25,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(ribbonColor || '#f0c451'),
      roughness: 0.2,
      metalness: 0.82,
    });

    // Hollow-looking Chest Base (4 walls + glowing interior floor!)
    const baseW = 1.55;
    const baseH = 0.78;
    const baseD = 1.25;
    const wallT = 0.1;

    const floorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(baseW, 0.08, baseD),
      bodyMat
    );
    floorMesh.position.y = 0.04;
    const frontWall = new THREE.Mesh(
      new THREE.BoxGeometry(baseW, baseH, wallT),
      bodyMat
    );
    frontWall.position.set(0, baseH / 2, baseD / 2 - wallT / 2);
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(baseW, baseH, wallT),
      bodyMat
    );
    backWall.position.set(0, baseH / 2, -baseD / 2 + wallT / 2);
    const leftWall = new THREE.Mesh(
      new THREE.BoxGeometry(wallT, baseH, baseD - wallT * 2),
      bodyMat
    );
    leftWall.position.set(-baseW / 2 + wallT / 2, baseH / 2, 0);
    const rightWall = new THREE.Mesh(
      new THREE.BoxGeometry(wallT, baseH, baseD - wallT * 2),
      bodyMat
    );
    rightWall.position.set(baseW / 2 - wallT / 2, baseH / 2, 0);

    // Gold Corner Trim & Ribbon Straps on Base
    const frontRibbon = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, baseH + 0.02, baseD + 0.04),
      goldMat
    );
    frontRibbon.position.set(0, baseH / 2, 0);
    const sideRibbon = new THREE.Mesh(
      new THREE.BoxGeometry(baseW + 0.04, baseH + 0.02, 0.22),
      goldMat
    );
    sideRibbon.position.set(0, baseH / 2, 0);

    // Glowing Golden Core Plane nestled inside the open box!
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xfff7cc,
      transparent: true,
      opacity: 0.0,
    });
    const corePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(baseW - 0.16, baseD - 0.16),
      coreMat
    );
    corePlane.rotation.x = -Math.PI / 2;
    corePlane.position.y = baseH - 0.08;

    // Volumetric Rising Golden Light Cone (pours out when opened!)
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffe599,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beamCone = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 0.52, 2.35, 32, 1, true),
      beamMat
    );
    beamCone.position.y = baseH + 1.05;

    chestGroup.add(
      floorMesh,
      frontWall,
      backWall,
      leftWall,
      rightWall,
      frontRibbon,
      sideRibbon,
      corePlane,
      beamCone
    );

    // =====================================================
    // HINGED 3D LID PIVOT (at back edge of the chest!)
    // =====================================================
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, baseH, -baseD / 2);
    chestGroup.add(lidPivot);

    const lidH = 0.26;
    const lidMesh = new THREE.Mesh(
      new THREE.BoxGeometry(baseW + 0.08, lidH, baseD + 0.08),
      bodyMat
    );
    lidMesh.position.set(0, lidH / 2, baseD / 2);

    // Gold Clasp / Ribbon on Lid
    const lidRibbon1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, lidH + 0.03, baseD + 0.12),
      goldMat
    );
    lidRibbon1.position.set(0, lidH / 2, baseD / 2);
    const lidRibbon2 = new THREE.Mesh(
      new THREE.BoxGeometry(baseW + 0.12, lidH + 0.03, 0.24),
      goldMat
    );
    lidRibbon2.position.set(0, lidH / 2, baseD / 2);

    // Gold Front Latch Buckle
    const latch = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.16, 0.12),
      goldMat
    );
    latch.position.set(0, 0.06, baseD + 0.04);

    // Sculpted Gold Bow on Lid Top
    const bowL = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.042, 10, 22),
      goldMat
    );
    bowL.position.set(-0.13, lidH + 0.1, baseD / 2);
    bowL.rotation.set(0.25, 0.35, 0.45);
    const bowR = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.042, 10, 22),
      goldMat
    );
    bowR.position.set(0.13, lidH + 0.1, baseD / 2);
    bowR.rotation.set(0.25, -0.35, -0.45);

    lidPivot.add(lidMesh, lidRibbon1, lidRibbon2, latch, bowL, bowR);

    // Rising Golden Sparkle Particles
    const sparkCount = 42;
    const sparkPos = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i++) {
      sparkPos[i * 3] = (Math.random() - 0.5) * 1.4;
      sparkPos[i * 3 + 1] = 0.5 + Math.random() * 2.2;
      sparkPos[i * 3 + 2] = (Math.random() - 0.5) * 1.2;
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0xfff5c0,
      size: 0.09,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
    });
    const sparks = new THREE.Points(sparkGeo, sparkMat);
    scene.add(sparks);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.getElapsedTime();
      const curPhase = phaseRef.current;
      const prog = tapProgressRef.current;

      // Decay tactile tap jolt smoothly
      if (joltRef.current > 0.001) {
        joltRef.current = Math.max(0, joltRef.current - dt * 4.2);
      }
      const jolt = joltRef.current;

      if (curPhase === 'closed') {
        chestGroup.position.y = Math.sin(t * 2.4) * 0.05;
        chestGroup.rotation.y = Math.sin(t * 0.7) * 0.18;
        chestGroup.rotation.z += (0 - chestGroup.rotation.z) * 0.15;
        chestGroup.scale.setScalar(1);
        lidPivot.rotation.x += (0 - lidPivot.rotation.x) * 0.12;
        innerLight.intensity += (0.2 - innerLight.intensity) * 0.1;
        coreMat.opacity += (0 - coreMat.opacity) * 0.1;
        beamMat.opacity += (0 - beamMat.opacity) * 0.1;
        sparkMat.opacity += (0.15 - sparkMat.opacity) * 0.1;
      } else if (curPhase === 'tapping') {
        // Tactile tap-to-open: chest bounces/wiggles on each tap, lid peeks slightly, golden glow leaks out!
        const hop = Math.sin(jolt * Math.PI) * 0.18;
        const wiggle = Math.sin(jolt * Math.PI * 3) * 0.16 * jolt;
        const squash = 1 + Math.sin(jolt * Math.PI) * 0.07;

        chestGroup.position.y = hop;
        chestGroup.rotation.y = Math.sin(t * 1.1) * 0.12 + wiggle * 0.7;
        chestGroup.rotation.z = wiggle;
        chestGroup.scale.set(squash, 1 / Math.sqrt(squash), squash);

        // Lid peeks slightly open as taps build up, plus pops a bit on each tap!
        const targetLidPeek = -(prog * 0.24 + jolt * 0.18);
        lidPivot.rotation.x += (targetLidPeek - lidPivot.rotation.x) * 0.22;

        const targetLeakGlow = 0.6 + prog * 4.5 + jolt * 3.0;
        innerLight.intensity += (targetLeakGlow - innerLight.intensity) * 0.18;
        coreMat.opacity += (Math.min(0.85, prog * 0.65 + jolt * 0.35) - coreMat.opacity) * 0.18;
        beamMat.opacity += (Math.min(0.24, prog * 0.14 + jolt * 0.12) - beamMat.opacity) * 0.18;
        sparkMat.opacity += (0.25 + prog * 0.55 - sparkMat.opacity) * 0.15;

        const arr = sparkGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < sparkCount; i++) {
          arr[i * 3 + 1] += dt * (0.45 + prog * 0.6 + jolt * 0.9);
          if (arr[i * 3 + 1] > 2.6) {
            arr[i * 3] = (Math.random() - 0.5) * 1.1;
            arr[i * 3 + 1] = 0.65;
            arr[i * 3 + 2] = (Math.random() - 0.5) * 0.9;
          }
        }
        sparkGeo.attributes.position.needsUpdate = true;
      } else {
        // Dramatic hinged lid swing wide open + blazing golden light pouring out!
        chestGroup.position.y += (0 - chestGroup.position.y) * 0.12;
        chestGroup.rotation.y += (-0.28 - chestGroup.rotation.y) * 0.08;
        chestGroup.rotation.z += (0 - chestGroup.rotation.z) * 0.15;
        chestGroup.scale.setScalar(1);
        lidPivot.rotation.x += (-1.72 - lidPivot.rotation.x) * 0.095;

        const targetGlow = curPhase === 'open' ? 11.5 : 8.5;
        innerLight.intensity += (targetGlow - innerLight.intensity) * 0.1;
        coreMat.opacity += (0.98 - coreMat.opacity) * 0.12;
        beamMat.opacity += (0.42 + Math.sin(t * 8) * 0.08 - beamMat.opacity) * 0.1;
        sparkMat.opacity += (0.95 - sparkMat.opacity) * 0.12;

        // Float sparkles upward out of the open box
        const arr = sparkGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < sparkCount; i++) {
          arr[i * 3 + 1] += dt * (1.1 + (i % 4) * 0.35);
          if (arr[i * 3 + 1] > 3.1) {
            arr[i * 3] = (Math.random() - 0.5) * 1.1;
            arr[i * 3 + 1] = 0.65;
            arr[i * 3 + 2] = (Math.random() - 0.5) * 0.9;
          }
        }
        sparkGeo.attributes.position.needsUpdate = true;
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [boxColor, ribbonColor]);

  return (
    <div
      onClick={onClick}
      className="relative mx-auto w-full max-w-[340px] h-[195px] sm:h-[250px] rounded-2xl sm:rounded-3xl overflow-hidden cursor-pointer"
      style={{
        background:
          'radial-gradient(circle at 50% 62%, rgba(28, 72, 48, 0.85) 0%, rgba(12, 26, 20, 0.96) 62%, rgba(8, 12, 10, 1) 100%)',
      }}
    >
      <div ref={mountRef} className="w-full h-full" />
    </div>
  );
};
