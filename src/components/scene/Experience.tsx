import React, { useCallback, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { CameraControls, Environment, Lightformer } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import { PhotoOrnamentData } from '../../data/ornamentConfig';
import { PhotorealTree } from './PhotorealTree';
import { PhotoOrnaments } from './PhotoOrnaments';
import { CozyRoom } from './CozyRoom';
import { Fireplace } from './Fireplace';
import { SnowSystem } from './SnowSystem';
import { HolidayTrain } from './HolidayTrain';

interface ExperienceProps {
  isMobile: boolean;
  ornaments: PhotoOrnamentData[];
  selectedOrnament: PhotoOrnamentData | null;
  onSelectOrnament: (ornament: PhotoOrnamentData | null) => void;
  resetSignal: number;
  findNextSignal: number;
  shakeSignal: number;
  onTreeShake: () => void;
}

export const Experience: React.FC<ExperienceProps> = ({
  isMobile,
  ornaments,
  selectedOrnament,
  onSelectOrnament,
  resetSignal,
  findNextSignal,
  shakeSignal,
  onTreeShake,
}) => {
  const controlsRef = useRef<CameraControls>(null);
  const prevPoseRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const selectedRef = useRef<PhotoOrnamentData | null>(selectedOrnament);
  selectedRef.current = selectedOrnament;
  const lastFindSignalRef = useRef(0);
  const lastResetSignalRef = useRef(0);
  const { size, camera } = useThree();
  const isPortrait = size.height > size.width;

  const getHomePose = useCallback(() => {
    if (isPortrait) {
      return {
        pos: [1.55, 3.15, 9.6] as [number, number, number],
        target: [-0.2, 2.85, -0.2] as [number, number, number],
      };
    }
    return {
      pos: [1.95, 3.05, 8.6] as [number, number, number],
      target: [-0.35, 2.75, -0.25] as [number, number, number],
    };
  }, [isPortrait]);

  // Set initial cozy room + fireplace + tree framing & soft room boundary
  useEffect(() => {
    if (!controlsRef.current) return;
    const { pos, target } = getHomePose();
    controlsRef.current.setBoundary(
      new THREE.Box3(new THREE.Vector3(-6.5, 0.2, -3.2), new THREE.Vector3(6.5, 7.8, 9.5))
    );
    controlsRef.current.setLookAt(pos[0], pos[1], pos[2], target[0], target[1], target[2], false);
  }, [getHomePose]);

  // Smoothly fly camera to selected ornament (stable callback — no runaway re-triggers!)
  const focusOrnament = useCallback(
    (orn: PhotoOrnamentData, worldPos?: THREE.Vector3) => {
      if (!controlsRef.current) return;

      if (!selectedRef.current) {
        const curPos = new THREE.Vector3();
        const curTarget = new THREE.Vector3();
        controlsRef.current.getPosition(curPos);
        controlsRef.current.getTarget(curTarget);
        prevPoseRef.current = { pos: curPos, target: curTarget };
      }

      const norm = new THREE.Vector3(...orn.outwardNormal).normalize();
      const center =
        worldPos ??
        new THREE.Vector3(
          0.55 + orn.position[0] + norm.x * 0.22,
          orn.position[1] - (0.13 + orn.radius),
          0.2 + orn.position[2] + norm.z * 0.22
        );

      const dist = isPortrait ? 0.66 : 0.56;
      const camPos = center
        .clone()
        .add(norm.clone().multiplyScalar(dist))
        .add(new THREE.Vector3(0, 0.02, 0));

      controlsRef.current.setLookAt(
        camPos.x,
        camPos.y,
        camPos.z,
        center.x,
        center.y,
        center.z,
        true
      );
      onSelectOrnament(orn);
    },
    [isPortrait, onSelectOrnament]
  );

  // Handle Reset View button (only when resetSignal increments)
  useEffect(() => {
    if (resetSignal === lastResetSignalRef.current || !controlsRef.current) return;
    lastResetSignalRef.current = resetSignal;
    onSelectOrnament(null);
    prevPoseRef.current = null;
    const { pos, target } = getHomePose();
    controlsRef.current.setLookAt(pos[0], pos[1], pos[2], target[0], target[1], target[2], true);
  }, [resetSignal, getHomePose, onSelectOrnament]);

  // Handle "Back from Ornament" (selectedOrnament becomes null from HUD)
  const prevSelectedRef = useRef<PhotoOrnamentData | null>(null);
  useEffect(() => {
    if (prevSelectedRef.current && !selectedOrnament && controlsRef.current) {
      if (prevPoseRef.current) {
        const { pos, target } = prevPoseRef.current;
        controlsRef.current.setLookAt(pos.x, pos.y, pos.z, target.x, target.y, target.z, true);
        prevPoseRef.current = null;
      } else {
        const { pos, target } = getHomePose();
        controlsRef.current.setLookAt(pos[0], pos[1], pos[2], target[0], target[1], target[2], true);
      }
    }
    prevSelectedRef.current = selectedOrnament;
  }, [selectedOrnament, getHomePose]);

  // Handle "Find / Next Ornament" HUD trigger (strictly once per click!)
  const nextIdxRef = useRef(0);
  useEffect(() => {
    if (findNextSignal === lastFindSignalRef.current || ornaments.length === 0) return;
    lastFindSignalRef.current = findNextSignal;
    const orn = ornaments[nextIdxRef.current % ornaments.length];
    nextIdxRef.current += 1;
    focusOrnament(orn);
  }, [findNextSignal, ornaments, focusOrnament]);

  // Exit reveal if user pinches out significantly while viewing an ornament
  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl || !selectedOrnament) return;
    const onControl = () => {
      const target = new THREE.Vector3();
      ctrl.getTarget(target);
      if (camera.position.distanceTo(target) > 1.35) {
        onSelectOrnament(null);
      }
    };
    ctrl.addEventListener('control', onControl);
    return () => {
      ctrl.removeEventListener('control', onControl);
    };
  }, [selectedOrnament, camera, onSelectOrnament]);

  const shadowRes = isMobile ? 1024 : 2048;

  return (
    <>
      <color attach="background" args={['#18100d']} />
      <fogExp2 attach="fog" args={['#18100d', 0.034]} />

      {/* Procedural Warm Room & Window IBL Reflections for Glass Baubles */}
      <Environment resolution={256}>
        {/* Cozy warm room ceiling & lamp bounce */}
        <Lightformer form="rect" intensity={2.2} color="#ffe3b5" position={[4, 6, 5]} scale={[6, 4, 1]} target={[0, 2, 0]} />
        {/* Warm fireplace bounce from the left */}
        <Lightformer form="circle" intensity={3.4} color="#ff852b" position={[-6, 2, -4]} scale={4.5} target={[0, 2, 0]} />
        {/* Cool blue winter window reflection from the right */}
        <Lightformer form="rect" intensity={2.4} color="#9bc8ff" position={[6, 4, -5]} scale={[4, 6, 1]} target={[0, 2, 0]} />
        {/* Soft floor bounce */}
        <Lightformer form="ring" intensity={0.7} color="#5e3a24" position={[0, -4, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={10} />
      </Environment>

      {/* Studio-Quality Cozy Room Lighting */}
      <hemisphereLight args={['#b8d0ee', '#382215', 0.68]} />
      <directionalLight
        position={[5.2, 8.4, 6.2]}
        intensity={1.35}
        color="#ffe5be"
        castShadow
        shadow-mapSize={[shadowRes, shadowRes]}
        shadow-camera-near={1}
        shadow-camera-far={24}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={8}
        shadow-camera-bottom={-3}
        shadow-bias={-0.0005}
      />
      {/* Warm inner tree radiance */}
      <pointLight position={[0.55, 1.9, 0.2]} color="#ffad42" intensity={2.2} distance={6.5} decay={1.7} />
      <pointLight position={[0.55, 3.8, 0.2]} color="#ffca6e" intensity={1.7} distance={5.8} decay={1.7} />

      {/* True 3D Camera Controls (Physical Dolly into Branches, Zero Floor Clipping) */}
      <CameraControls
        ref={controlsRef}
        makeDefault
        minDistance={0.45}
        maxDistance={11.5}
        minPolarAngle={0.25}
        maxPolarAngle={Math.PI / 2 - 0.04}
        smoothTime={0.65}
        draggingSmoothTime={0.14}
        dollyToCursor
        truckSpeed={0.8}
      />

      {/* Click empty background to exit ornament reveal */}
      <group
        onPointerMissed={() => {
          if (selectedOrnament) onSelectOrnament(null);
        }}
      >
        <CozyRoom />
        <Fireplace />
        <PhotorealTree isMobile={isMobile} shakeSignal={shakeSignal} onTreeShake={onTreeShake} />
        <HolidayTrain />
        <PhotoOrnaments
          ornaments={ornaments}
          selectedId={selectedOrnament?.id ?? null}
          shakeSignal={shakeSignal}
          onSelectOrnament={(orn, wp) => {
            if (selectedOrnament?.id === orn.id) {
              onSelectOrnament(null);
            } else {
              focusOrnament(orn, wp);
            }
          }}
        />
        <SnowSystem />
      </group>

      {/* Selective Post-Processing Bloom + Cinematic 35mm Warm Vignette with MSAA 4x */}
      <EffectComposer multisampling={4}>
        <Bloom mipmapBlur luminanceThreshold={1.06} intensity={0.46} />
        <Vignette eskil={false} offset={0.22} darkness={0.44} />
      </EffectComposer>
    </>
  );
};
