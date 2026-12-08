import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { generatePhotoOrnaments, PhotoOrnamentData } from './data/ornamentConfig';
import { EXACT_COPY, GIFT_HOTSPOTS } from './data/holidayData';
import { DrawOutcome, GiftHotspot, HolidayAppState, RoomGalleryItem } from './types/holiday';
import {
  claimWonPrize,
  declineWonPrize,
  executeGiftDraw,
  getDefaultState,
  getOrCreateDeviceId,
  loadAppState,
  loadBrokenOrnaments,
  recordDeviceVisit,
  saveAppState,
  saveBrokenOrnaments,
} from './lib/storageRepo';
import { fetchCloudState, getCloudDbUrl } from './lib/cloudSync';
import { audioEngine } from './lib/audioEngine';
import { Experience } from './components/scene/Experience';
import { MobileHUD } from './components/ui/MobileHUD';
import { PrintableQRPage } from './components/ui/PrintableQRPage';
import { GiftFlowModal } from './components/GiftFlowModal';
import { HiddenAdminPanel } from './components/HiddenAdminPanel';
import { RoomMediaModal } from './components/RoomMediaModal';

function getRoute(): '/' | '/qr' {
  if (
    window.location.pathname.startsWith('/qr') ||
    window.location.hash.includes('/qr')
  ) {
    return '/qr';
  }
  return '/';
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<'/' | '/qr'>(getRoute);
  const [deviceId] = useState<string>(() => getOrCreateDeviceId());
  const [appState, setAppState] = useState<HolidayAppState>(() => loadAppState());
  const [brokenOrnaments, setBrokenOrnaments] = useState<string[]>(() =>
    loadBrokenOrnaments()
  );

  const [selectedOrnament, setSelectedOrnament] = useState<PhotoOrnamentData | null>(null);
  const [discoveredIds, setDiscoveredIds] = useState<Set<number>>(() => new Set());
  const [resetSignal, setResetSignal] = useState(0);
  const [findNextSignal, setFindNextSignal] = useState(0);
  const [shakeSignal, setShakeSignal] = useState(0);
  const [spinSignal, setSpinSignal] = useState(0);
  const [ready, setReady] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const [selectedGift, setSelectedGift] = useState<GiftHotspot | null>(null);
  const [selectedMedia, setSelectedMedia] = useState<RoomGalleryItem | null>(null);
  const [forcedPreviewOutcome, setForcedPreviewOutcome] = useState<DrawOutcome | null>(
    null
  );
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [adminTestMode, setAdminTestMode] = useState(false);

  const secretTapsRef = useRef<number[]>([]);
  const visitRecordedRef = useRef(false);

  // Record QR scan on first mount + sync with Cloud DB if configured
  useEffect(() => {
    if (visitRecordedRef.current) return;
    visitRecordedRef.current = true;
    const syncInit = async () => {
      const remote = await fetchCloudState();
      if (remote) {
        setAppState((local) => {
          const merged = (remote.updatedAt ?? 0) >= (local.updatedAt ?? 0) ? remote : local;
          return recordDeviceVisit(merged, deviceId);
        });
      } else {
        setAppState((prev) => recordDeviceVisit(prev, deviceId));
      }
    };
    void syncInit();
  }, [deviceId]);

  // Live cross-phone polling every 3.5s when Cloud DB URL is connected
  useEffect(() => {
    if (!getCloudDbUrl()) return;
    const id = window.setInterval(async () => {
      const remote = await fetchCloudState();
      if (!remote) return;
      setAppState((prev) => {
        if ((remote.updatedAt ?? 0) > (prev.updatedAt ?? 0)) {
          saveAppState(remote, false);
          return remote;
        }
        return prev;
      });
    }, 3500);
    return () => window.clearInterval(id);
  }, []);

  // Smartphone shake detection + Ctrl+Shift+A hidden admin shortcut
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
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setIsAdminOpen((v) => !v);
      }
    };
    window.addEventListener('devicemotion', onMotion);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('devicemotion', onMotion);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const isMobile = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.innerWidth < 768 ||
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
    );
  }, []);

  const ornaments = useMemo(() => generatePhotoOrnaments(), []);

  useEffect(() => {
    const onNav = () => setRoute(getRoute());
    window.addEventListener('popstate', onNav);
    window.addEventListener('hashchange', onNav);
    return () => {
      window.removeEventListener('popstate', onNav);
      window.removeEventListener('hashchange', onNav);
    };
  }, []);

  const navigate = (to: '/' | '/qr') => {
    if (to === '/qr') {
      window.location.hash = '#/qr-poster';
    } else {
      window.location.hash = '';
    }
    setRoute(to);
  };

  const currentDevice = appState.devices[deviceId];
  const allowedOpens = currentDevice?.allowedOpens ?? 1;
  const opensUsed = currentDevice?.opensUsed ?? (currentDevice?.hasOpenedGift ? 1 : 0);
  const effectiveLocked = adminTestMode ? false : opensUsed >= allowedOpens;
  const totalPrizes = appState.prizes.reduce((s, p) => s + p.totalStock, 0);
  const remainingPrizes = appState.prizes.reduce(
    (s, p) => s + Math.max(0, p.totalStock - p.wonCount),
    0
  );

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

  const handleSpinTree = () => {
    audioEngine.playTreeSpinWhoosh();
    setSpinSignal((s) => s + 1);
    setShakeSignal((s) => s + 1);
  };

  const handleBreakOrnament = (id: string) => {
    setBrokenOrnaments((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      saveBrokenOrnaments(next);
      return next;
    });
  };

  const handleRestoreOrnaments = () => {
    saveBrokenOrnaments([]);
    setBrokenOrnaments([]);
  };

  const handleSecretAdminTap = () => {
    const now = Date.now();
    secretTapsRef.current = [
      ...secretTapsRef.current.filter((t) => now - t < 2400),
      now,
    ];
    if (secretTapsRef.current.length >= 5) {
      secretTapsRef.current = [];
      setIsAdminOpen(true);
    }
  };

  const handleConfirmGiftDraw = (): DrawOutcome => {
    if (forcedPreviewOutcome) {
      const out = forcedPreviewOutcome;
      setForcedPreviewOutcome(null);
      return out;
    }
    const { nextState, outcome } = executeGiftDraw(appState, deviceId);
    setAppState(nextState);
    return outcome;
  };

  const handleClaimPrize = (prizeId: string) => {
    setAppState((prev) => claimWonPrize(prev, deviceId, prizeId));
  };

  const handleDeclinePrize = () => {
    setAppState((prev) => declineWonPrize(prev, deviceId));
  };

  const handlePreviewOutcome = (type: 'win' | 'prank' | 'loss3') => {
    const now = new Date().toISOString();
    let preview: DrawOutcome;
    if (type === 'win') {
      const samplePrize =
        appState.prizes[Math.floor(Math.random() * appState.prizes.length)];
      preview = {
        type: 'win',
        prizeId: samplePrize.id,
        prizeName: samplePrize.name,
        prizeDescription: samplePrize.description,
        prizeImages: samplePrize.images,
        headline: `გილოცავ! შენ მოიგე — ${samplePrize.name} 🎉`,
        message: EXACT_COPY.winDelivery,
        timestamp: now,
      };
    } else if (type === 'prank') {
      preview = {
        type: 'prank',
        headline: 'სიურპრიზი... 👀',
        message: EXACT_COPY.prankInitial,
        prankReveal: EXACT_COPY.prankReveal,
        timestamp: now,
      };
    } else {
      preview = {
        type: 'loss3',
        headline: 'სამაგიეროდ ნაძვის ხე გვაქვს! 🎄',
        message: EXACT_COPY.loss3,
        allowTreeSpinAction: true,
        timestamp: now,
      };
    }
    setAdminTestMode(true);
    setForcedPreviewOutcome(preview);
    setIsAdminOpen(false);
    setSelectedGift(GIFT_HOTSPOTS[0]);
  };

  const handleUpdateState = (next: HolidayAppState) => {
    saveAppState(next);
    setAppState(next);
  };

  const handleResetAll = () => {
    const fresh = getDefaultState();
    saveAppState(fresh);
    setAppState(fresh);
    handleRestoreOrnaments();
  };

  const handleUnlockCurrentDevice = () => {
    const prev = appState.devices[deviceId];
    if (!prev) return;
    handleUpdateState({
      ...appState,
      devices: {
        ...appState.devices,
        [deviceId]: {
          ...prev,
          hasOpenedGift: false,
          opensUsed: 0,
          allowedOpens: Math.max(1, prev.allowedOpens ?? 1),
          outcome: undefined,
        },
      },
    });
  };

  const handleGrantExtraAttempts = (targetDeviceId: string, extra: number) => {
    const prev = appState.devices[targetDeviceId];
    if (!prev) return;
    const nextAllowed = (prev.allowedOpens ?? 1) + extra;
    const used = prev.opensUsed ?? (prev.hasOpenedGift ? 1 : 0);
    handleUpdateState({
      ...appState,
      devices: {
        ...appState.devices,
        [targetDeviceId]: {
          ...prev,
          allowedOpens: nextAllowed,
          opensUsed: used,
          hasOpenedGift: used >= nextAllowed,
        },
      },
    });
  };

  if (route === '/qr') {
    return <PrintableQRPage onBackToTree={() => navigate('/')} />;
  }

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-[#18100d] select-none">
      {contextLost ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center text-[#f5efe4]">
          <p className="text-base font-medium">WebGL კონტექსტი შეწყდა.</p>
          <button
            onClick={() => window.location.reload()}
            className="rounded-full bg-[#e6c57a] px-5 py-2 text-sm font-semibold text-[#18100d]"
          >
            3D ნაძვის ხის განახლება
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
              spinSignal={spinSignal}
              onTreeShake={() => setShakeSignal((s) => s + 1)}
              brokenOrnaments={brokenOrnaments}
              onBreakOrnament={handleBreakOrnament}
              onSelectGift={(gift) => {
                setForcedPreviewOutcome(null);
                setSelectedGift(gift);
              }}
              onSelectMedia={(item) => setSelectedMedia(item)}
            />
          </Suspense>
        </Canvas>
      )}

      <MobileHUD
        ready={ready}
        selectedOrnament={selectedOrnament}
        adminTestMode={adminTestMode}
        hasOpenedGift={effectiveLocked}
        remainingPrizes={remainingPrizes}
        totalPrizes={totalPrizes}
        onBackFromOrnament={() => setSelectedOrnament(null)}
        onResetView={() => setResetSignal((s) => s + 1)}
        onFindNext={() => setFindNextSignal((s) => s + 1)}
        onShakeTree={() => setShakeSignal((s) => s + 1)}
        onSpinTree={handleSpinTree}
        onOpenQR={() => navigate('/qr')}
        onOpenAdmin={() => setIsAdminOpen(true)}
      />

      <GiftFlowModal
        gift={selectedGift}
        hasAlreadyOpened={effectiveLocked}
        previousOutcome={currentDevice?.outcome}
        locationNote={appState.locationNote}
        onClose={() => {
          setSelectedGift(null);
          setForcedPreviewOutcome(null);
        }}
        onConfirmDraw={handleConfirmGiftDraw}
        onClaimPrize={handleClaimPrize}
        onDeclinePrize={handleDeclinePrize}
        onSpinTree={handleSpinTree}
      />

      <RoomMediaModal
        item={selectedMedia}
        onClose={() => setSelectedMedia(null)}
      />

      <HiddenAdminPanel
        isOpen={isAdminOpen}
        state={appState}
        currentDeviceId={deviceId}
        adminTestMode={adminTestMode}
        onToggleAdminTestMode={() => setAdminTestMode((v) => !v)}
        onPreviewOutcome={handlePreviewOutcome}
        onRestoreOrnaments={handleRestoreOrnaments}
        onClose={() => setIsAdminOpen(false)}
        onUpdateState={handleUpdateState}
        onResetAll={handleResetAll}
        onUnlockCurrentDevice={handleUnlockCurrentDevice}
        onGrantExtraAttempts={handleGrantExtraAttempts}
        onOpenPoster={() => {
          setIsAdminOpen(false);
          navigate('/qr');
        }}
      />
    </main>
  );
};

export default App;
