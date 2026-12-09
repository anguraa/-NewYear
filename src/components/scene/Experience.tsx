import React, { Suspense, useCallback, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { CameraControls, Environment, Lightformer } from '@react-three/drei';
import { Bloom, EffectComposer, SMAA, Vignette } from '@react-three/postprocessing';
import { PhotoOrnamentData } from '../../data/ornamentConfig';
import { GiftHotspot, RoomGalleryItem } from '../../types/holiday';
import { PhotorealTree } from './PhotorealTree';
import { PhotoOrnaments } from './PhotoOrnaments';
import { CozyRoom } from './CozyRoom';
import { Fireplace } from './Fireplace';
import { SnowSystem } from './SnowSystem';
import { HolidayTrain } from './HolidayTrain';
import { BreakableBaubles3D } from './BreakableBaubles3D';

interface ExperienceProps {
  isMobile: boolean;
  ornaments: PhotoOrnamentData[];
  selectedOrnament: PhotoOrnamentData | null;
  onSelectOrnament: (ornament: PhotoOrnamentData | null) => void;
  resetSignal: number;
  findNextSignal: number;
  shakeSignal: number;
  spinSignal: number;
  onTreeShake: () => void;
  brokenOrnaments: string[];
  onBreakOrnament: (id: string) => void;
  onSelectGift: (gift: GiftHotspot) => void;
  onSelectMedia: (item: RoomGalleryItem) => void;
}

export const Experience: React.FC<ExperienceProps> = ({
  isMobile,
  ornaments,
  selectedOrnament,
  onSelectOrnament,
  resetSignal,
  findNextSignal,
  shakeSignal,
  spinSignal,
  onTreeShake,
  brokenOrnaments,
  onBreakOrnament,
  onSelectGift,
  onSelectMedia,
}) => {
  const controlsRef = useRef<CameraControls>(null);
  const prevPoseRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const selectedRef = useRef<PhotoOrnamentData | null>(selectedOrnament);
  selectedRef.current = selectedOrnament;
  const lastFindSignalRef = useRef(0);
  const lastResetSignalRef = useRef(0);
  const lastSpinSignalRef = useRef(0);
  const { size, camera } = useThree();
  const isPortrait = size.height > size.width;

  const getHomePose = useCallback(() => {
    if (isPortrait) {
      return {
        pos: [1.35, 3.05, 10.3] as [number, number, number],
        target: [0.45, 2.55, 2.1] as [number, number, number],
      };
    }
    return {
      pos: [1.85, 3.0, 9.6] as [number, number, number],
      target: [0.1, 2.65, 1.85] as [number, number, number],
    };
  }, [isPortrait]);

  useEffect(() => {
    if (!controlsRef.current) return;
    const { pos, target } = getHomePose();
    controlsRef.current.setBoundary(
      new THREE.Box3(new THREE.Vector3(-6.2, 0.2, -2.5), new THREE.Vector3(6.2, 7.6, 8.8))
    );
    controlsRef.current.setLookAt(pos[0], pos[1], pos[2], target[0], target[1], target[2], false);
  }, [getHomePose]);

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
          2.25 + orn.position[2] + norm.z * 0.22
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

  // Smooth 360° Tree Spin Orbit!
  useEffect(() => {
    if (spinSignal === lastSpinSignalRef.current || !controlsRef.current) return;
    lastSpinSignalRef.current = spinSignal;
    onSelectOrnament(null);
    controlsRef.current.rotate(Math.PI * 2, 0, true);
  }, [spinSignal, onSelectOrnament]);

  // Reset View
  useEffect(() => {
    if (resetSignal === lastResetSignalRef.current || !controlsRef.current) return;
    lastResetSignalRef.current = resetSignal;
    onSelectOrnament(null);
    prevPoseRef.current = null;
    const { pos, target } = getHomePose();
    controlsRef.current.setLookAt(pos[0], pos[1], pos[2], target[0], target[1], target[2], true);
  }, [resetSignal, getHomePose, onSelectOrnament]);

  // Back from Ornament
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

  // Find Next Ornament
  const nextIdxRef = useRef(0);
  useEffect(() => {
    if (findNextSignal === lastFindSignalRef.current || ornaments.length === 0) return;
    lastFindSignalRef.current = findNextSignal;
    const orn = ornaments[nextIdxRef.current % ornaments.length];
    nextIdxRef.current += 1;
    focusOrnament(orn);
  }, [findNextSignal, ornaments, focusOrnament]);

  // Exit reveal on pinch out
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
    return () => ctrl.removeEventListener('control', onControl);
  }, [selectedOrnament, camera, onSelectOrnament]);

  // Keep camera smoothly inside the cozy room walls while allowing full 360° orbit around the centered tree!
  useFrame(() => {
    const padX = 8.4;
    const minZ = -4.95;
    const maxZ = 11.1;
    let clamped = false;
    if (camera.position.x < -padX) { camera.position.x = -padX; clamped = true; }
    if (camera.position.x > padX) { camera.position.x = padX; clamped = true; }
    if (camera.position.z < minZ) { camera.position.z = minZ; clamped = true; }
    if (camera.position.z > maxZ) { camera.position.z = maxZ; clamped = true; }
    if (camera.position.y < 0.55) { camera.position.y = 0.55; clamped = true; }
    if (camera.position.y > 8.1) { camera.position.y = 8.1; clamped = true; }
    if (clamped && controlsRef.current) {
      const t = new THREE.Vector3();
      controlsRef.current.getTarget(t);
      controlsRef.current.setPosition(camera.position.x, camera.position.y, camera.position.z, false);
      controlsRef.current.setTarget(t.x, t.y, t.z, false);
    }
  });

  const handleGiftFocus = (gift: GiftHotspot, worldPos: THREE.Vector3) => {
    if (controlsRef.current) {
      const dir = new THREE.Vector3(worldPos.x - 0.55, 0, worldPos.z - 2.25).normalize();
      const camPos = worldPos
        .clone()
        .add(dir.multiplyScalar(2.4))
        .add(new THREE.Vector3(0, 1.1, 0));
      controlsRef.current.setLookAt(
        camPos.x,
        camPos.y,
        camPos.z,
        worldPos.x,
        worldPos.y + 0.1,
        worldPos.z,
        true
      );
    }
    onSelectGift(gift);
  };

  const shadowRes = isMobile ? 1024 : 2048;

  return (
    <>
      <color attach="background" args={['#18100d']} />
      <fogExp2 attach="fog" args={['#18100d', 0.034]} />

      <Environment resolution={256}>
        <Lightformer form="rect" intensity={2.2} color="#ffe3b5" position={[4, 6, 5]} scale={[6, 4, 1]} target={[0, 2, 0]} />
        <Lightformer form="circle" intensity={3.4} color="#ff852b" position={[-6, 2, -4]} scale={4.5} target={[0, 2, 0]} />
        <Lightformer form="rect" intensity={2.4} color="#9bc8ff" position={[6, 4, -5]} scale={[4, 6, 1]} target={[0, 2, 0]} />
        <Lightformer form="ring" intensity={0.7} color="#5e3a24" position={[0, -4, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={10} />
      </Environment>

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
      <pointLight position={[0.55, 1.9, 2.25]} color="#ffad42" intensity={2.2} distance={6.5} decay={1.7} />
      <pointLight position={[0.55, 3.8, 2.25]} color="#ffca6e" intensity={1.7} distance={5.8} decay={1.7} />

      <CameraControls
        ref={controlsRef}
        makeDefault
        minDistance={0.45}
        maxDistance={7.6}
        minPolarAngle={0.25}
        maxPolarAngle={Math.PI / 2 - 0.04}
        smoothTime={0.65}
        draggingSmoothTime={0.14}
        dollyToCursor
        truckSpeed={0.8}
      />

      <group
        onPointerMissed={() => {
          if (selectedOrnament) onSelectOrnament(null);
        }}
      >
        <Suspense fallback={null}>
          <CozyRoom onSelectMedia={onSelectMedia} />
        </Suspense>
        <Fireplace />
        <PhotorealTree
          isMobile={isMobile}
          shakeSignal={shakeSignal}
          onTreeShake={onTreeShake}
          onSelectGift={handleGiftFocus}
        />
        <HolidayTrain />
        <BreakableBaubles3D brokenIds={brokenOrnaments} onBreak={onBreakOrnament} />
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

      {/* SMAA gives crisp, smooth edges on ornaments & needles on ALL mobile & desktop GPUs without MSAA freeze! */}
      <EffectComposer multisampling={isMobile ? 0 : 4}>
        <SMAA />
        <Bloom mipmapBlur luminanceThreshold={1.06} intensity={isMobile ? 0.36 : 0.46} />
        <Vignette eskil={false} offset={0.22} darkness={0.38} />
      </EffectComposer>
    </>
  );
};
