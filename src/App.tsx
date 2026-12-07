import React, { Suspense, useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { generatePhotoOrnaments, PhotoOrnamentData } from './data/ornamentConfig';
import { Experience } from './components/scene/Experience';
import { MobileHUD } from './components/ui/MobileHUD';
import { PrintableQRPage } from './components/ui/PrintableQRPage';

function getRoute(): '/' | '/qr' {
  return window.location.pathname.startsWith('/qr') ? '/qr' : '/';
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<'/' | '/qr'>(getRoute);
  const [manifestPhotos, setManifestPhotos] = useState<Array<{ id: number; url: string; title: string }>>();
  const [selectedOrnament, setSelectedOrnament] = useState<PhotoOrnamentData | null>(null);
  const [discoveredIds, setDiscoveredIds] = useState<Set<number>>(() => new Set());
  const [resetSignal, setResetSignal] = useState(0);
  const [findNextSignal, setFindNextSignal] = useState(0);
  const [shakeSignal, setShakeSignal] = useState(0);
  const [ready, setReady] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  // Real smartphone shake detection (DeviceMotion) to shake the 3D tree & hear pine rustle!
  useEffect(() => {
    let lastShakeTime = 0;
    const onMotion = (e: DeviceMotionEvent) => {
      const acc = e.accelerationIncludingGravity;
      if (!acc) return;
      const mag = Math.hypot(acc.x ?? 0, acc.y ?? 0, acc.z ?? 0);
      const now = Date.now();
      if (mag > 22 && now - lastShakeTime > 900) {
        lastShakeTime = now;
        setShakeSignal((s) => s + 1);
      }
    };
    window.addEventListener('devicemotion', onMotion);
    return () => window.removeEventListener('devicemotion', onMotion);
  }, []);

  const isMobile = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 768 || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  }, []);

  // Load synced photo manifest from public/photos/manifest.json
  useEffect(() => {
    fetch('/photos/manifest.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.photos?.length) setManifestPhotos(data.photos);
      })
      .catch(() => {
        // Fallback to default photo-01..photo-11 paths
      });
  }, []);

  const ornaments = useMemo(() => generatePhotoOrnaments(manifestPhotos), [manifestPhotos]);

  // Lightweight client-side history navigation
  useEffect(() => {
    const onPop = () => setRoute(getRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = (to: '/' | '/qr') => {
    window.history.pushState({}, '', to);
    setRoute(to);
  };

  const handleSelectOrnament = (orn: PhotoOrnamentData | null) => {
    setSelectedOrnament(orn);
    if (orn) {
      setDiscoveredIds((prev) => {
        const next = new Set(prev);
        next.add(orn.id);
        return next;
      });
    }
  };

  if (route === '/qr') {
    return <PrintableQRPage onBackToTree={() => navigate('/')} />;
  }

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-[#18100d] select-none">
      {contextLost ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center text-[#f5efe4]">
          <p className="text-base font-medium">WebGL context was interrupted.</p>
          <button
            onClick={() => window.location.reload()}
            className="rounded-full bg-[#e6c57a] px-5 py-2 text-sm font-semibold text-[#18100d]"
          >
            Reload 3D Tree
          </button>
        </div>
      ) : (
        <Canvas
          shadows="soft"
          dpr={[1, Math.min(typeof window !== 'undefined' ? window.devicePixelRatio : 1, 2)]}
          camera={{ fov: 46, near: 0.05, far: 80, position: [1.5, 3.0, 6.8] }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
          }}
          style={{ touchAction: 'none' }}
          onCreated={({ gl }) => {
            setTimeout(() => setReady(true), 450);
            gl.domElement.addEventListener('webglcontextlost', (e) => {
              e.preventDefault();
              setContextLost(true);
            });
          }}
        >
          <Suspense fallback={null}>
            <Experience
              isMobile={isMobile}
              ornaments={ornaments}
              selectedOrnament={selectedOrnament}
              onSelectOrnament={handleSelectOrnament}
              resetSignal={resetSignal}
              findNextSignal={findNextSignal}
              shakeSignal={shakeSignal}
              onTreeShake={() => setShakeSignal((s) => s + 1)}
            />
          </Suspense>
        </Canvas>
      )}

      <MobileHUD
        ready={ready}
        discoveredCount={discoveredIds.size}
        totalCount={ornaments.length}
        selectedOrnament={selectedOrnament}
        onBackFromOrnament={() => setSelectedOrnament(null)}
        onResetView={() => setResetSignal((s) => s + 1)}
        onFindNext={() => setFindNextSignal((s) => s + 1)}
        onShakeTree={() => setShakeSignal((s) => s + 1)}
        onOpenQR={() => navigate('/qr')}
      />
    </main>
  );
};

export default App;
