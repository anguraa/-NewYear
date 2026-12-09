import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { generatePhotoOrnaments, PhotoOrnamentData } from './data/ornamentConfig';
import { EXACT_COPY, GIFT_HOTSPOTS } from './data/holidayData';
import { DrawOutcome, GiftHotspot, HolidayAppState, RoomGalleryItem } from './types/holiday';
import {
  claimWonPrizeAtomic,
  declineWonPrizeAtomic,
  executeGiftDrawAtomic,
  getDefaultState,
  getDetailedDeviceModel,
  getDeviceFingerprint,
  getEffectiveDeviceLock,
  getOrCreateDeviceId,
  getSavedVisitorName,
  getShortUA,
  loadBrokenOrnaments,
  loadLocalCache,
  mergeCloudSnapshot,
  readFromIndexedDB,
  recordDeviceVisitAtomic,
  saveAdminConfigToCloud,
  saveBrokenOrnaments,
  saveLocalCache,
  saveVisitorNameLocal,
} from './lib/storageRepo';
import {
  clearCloudDevicesAndClaims,
  deleteClaimRecord,
  fetchCloudV2Snapshot,
  pushDeviceRecord,
  pushFingerprintLock,
  resetEntireCloudV2,
} from './lib/cloudSync';
import { audioEngine } from './lib/audioEngine';
import { Experience } from './components/scene/Experience';
import { LightingTheme } from './components/scene/PhotorealTree';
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

const OWNER_DEVICE_KEY = 'qr_holiday_owner_device_v1';

function detectOwnerDevice(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('admin') === '1' || window.location.hash.includes('admin')) {
      localStorage.setItem(OWNER_DEVICE_KEY, '1');
      if (params.has('admin')) {
        params.delete('admin');
        const qs = params.toString();
        const cleanUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', cleanUrl);
      }
      return true;
    }
    return localStorage.getItem(OWNER_DEVICE_KEY) === '1';
  } catch {
    return false;
  }
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<'/' | '/qr'>(getRoute);
  const [isOwnerDevice, setIsOwnerDevice] = useState<boolean>(() => detectOwnerDevice());
  const [fingerprint] = useState<string>(() => getDeviceFingerprint());
  const [deviceId, setDeviceId] = useState<string>(() => getOrCreateDeviceId(fingerprint));
  const [appState, setAppState] = useState<HolidayAppState>(() => loadLocalCache());
  const [cloudConnected, setCloudConnected] = useState(false);
  const [brokenOrnaments, setBrokenOrnaments] = useState<string[]>(() =>
    loadBrokenOrnaments()
  );

  const [selectedOrnament, setSelectedOrnament] = useState<PhotoOrnamentData | null>(null);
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
  const [lightingTheme, setLightingTheme] = useState<LightingTheme>('warm');
  const [fireworksSignal, setFireworksSignal] = useState(0);
  const [secretFound, setSecretFound] = useState<string[]>([]);
  const [fireworksToast, setFireworksToast] = useState(false);
  const [retryApprovedBanner, setRetryApprovedBanner] = useState(false);

  const visitRecordedRef = useRef(false);
  const prevAllowedOpensRef = useRef<number | null>(null);

  const isMobile = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.innerWidth < 768 ||
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
    );
  }, []);

  // Failsafe: never let any Android/iOS phone stay stuck on the loading overlay!
  useEffect(() => {
    const t = window.setTimeout(() => setReady(true), 2000);
    return () => window.clearTimeout(t);
  }, []);

  // Recover deviceId from IndexedDB ONLY if fingerprint fallback was used
  useEffect(() => {
    if (fingerprint !== 'fp_fallback') return;
    void readFromIndexedDB('qr_holiday_device_id_v2').then((savedId) => {
      if (savedId && savedId !== deviceId) {
        setDeviceId(savedId);
      }
    });
  }, [deviceId, fingerprint]);

  const refreshFromCloud = useCallback(async () => {
    const snap = await fetchCloudV2Snapshot();
    if (snap) {
      setCloudConnected(true);
      setAppState((local) => mergeCloudSnapshot(local, snap));
    }
  }, []);

  // Initial Cloud Sync + Record Atomic Visit (NEVER overwrites Admin config or other devices!)
  useEffect(() => {
    if (visitRecordedRef.current) return;
    visitRecordedRef.current = true;
    const init = async () => {
      const snap = await fetchCloudV2Snapshot();
      if (snap) {
        setCloudConnected(true);
        // If Firebase /v2/config does not exist yet on first-ever boot, seed it once
        let baseState = mergeCloudSnapshot(loadLocalCache(), snap);
        if (!snap.config) {
          await saveAdminConfigToCloud(baseState);
        }
        const withVisit = await recordDeviceVisitAtomic(baseState, deviceId, fingerprint);
        setAppState(withVisit);
      } else {
        const withVisit = await recordDeviceVisitAtomic(loadLocalCache(), deviceId, fingerprint);
        setAppState(withVisit);
      }
    };
    void init();
  }, [deviceId, fingerprint]);

  // Live Cross-Phone Polling every 3.5s (pulls Admin config changes, new prizes, win%, & live stock!)
  useEffect(() => {
    const id = window.setInterval(() => {
      void refreshFromCloud();
    }, 3500);
    return () => window.clearInterval(id);
  }, [refreshFromCloud]);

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

  // Strict multi-layer lock checking BOTH deviceId AND hardware fingerprint in Firebase!
  const lockInfo = getEffectiveDeviceLock(appState, deviceId, fingerprint);
  const effectiveLocked = adminTestMode ? false : lockInfo.isLocked;
  const currentDevice = appState.devices[deviceId];
  const pendingRetryCount = useMemo(
    () => Object.values(appState.devices || {}).filter((d) => d.retryRequested).length,
    [appState.devices]
  );

  // Detect live Admin +1 attempt approval from Firebase polling & celebrate!
  useEffect(() => {
    const prev = prevAllowedOpensRef.current;
    if (prev !== null && lockInfo.allowedOpens > prev) {
      setRetryApprovedBanner(true);
      audioEngine.playWinFanfare();
      const t = window.setTimeout(() => setRetryApprovedBanner(false), 5500);
      prevAllowedOpensRef.current = lockInfo.allowedOpens;
      return () => window.clearTimeout(t);
    }
    prevAllowedOpensRef.current = lockInfo.allowedOpens;
  }, [lockInfo.allowedOpens]);

  const handleCycleTheme = () => {
    setLightingTheme((prev) =>
      prev === 'warm' ? 'frost' : prev === 'frost' ? 'party' : 'warm'
    );
  };

  const handleSecretDiscover = useCallback((key: 'cat' | 'train' | 'moon') => {
    setSecretFound((prev) => {
      if (prev.includes(key)) return prev;
      const next = [...prev, key];
      if (next.length >= 3) {
        setFireworksSignal((s) => s + 1);
        setFireworksToast(true);
        window.setTimeout(() => setFireworksToast(false), 4800);
        return [];
      }
      return next;
    });
  }, []);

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

  const handleConfirmGiftDraw = (): DrawOutcome => {
    if (forcedPreviewOutcome) {
      const out = forcedPreviewOutcome;
      setForcedPreviewOutcome(null);
      return out;
    }
    const { nextState, outcome } = executeGiftDrawAtomic(appState, deviceId, fingerprint);
    setAppState(nextState);
    return outcome;
  };

  const handleClaimPrize = (prizeId: string) => {
    setAppState((prev) => claimWonPrizeAtomic(prev, deviceId, fingerprint, prizeId));
  };

  const handleDeclinePrize = () => {
    setAppState((prev) => declineWonPrizeAtomic(prev, deviceId, fingerprint));
  };

  const handlePreviewOutcome = (type: 'win' | 'prank' | 'loss3') => {
    const now = new Date().toISOString();
    let preview: DrawOutcome;
    if (type === 'win') {
      // Pick ONLY from active prizes that have remaining stock, using live configured weights!
      const activePool = appState.prizes.filter((p) => p.active !== false && p.totalStock > 0);
      const pool = activePool.length > 0 ? activePool : appState.prizes;
      const totalW = pool.reduce((s, p) => s + Math.max(1, p.weight || 15), 0);
      let roll = Math.random() * totalW;
      let samplePrize = pool[0];
      for (const p of pool) {
        roll -= Math.max(1, p.weight || 15);
        if (roll <= 0) {
          samplePrize = p;
          break;
        }
      }
      preview = {
        type: 'win',
        prizeId: samplePrize?.id,
        prizeName: samplePrize?.name || 'საჩუქარი',
        prizeDescription: samplePrize?.description,
        prizeImages: samplePrize?.images,
        headline: `გილოცავ! შენ მოიგე — ${samplePrize?.name || 'საჩუქარი'} 🎉`,
        message: EXACT_COPY.winDelivery,
        timestamp: now,
      };
    } else if (type === 'prank') {
      // Read LIVE from Admin's current bluffOutcomes list (NEVER hardcoded deleted texts!)
      const pranks = appState.bluffOutcomes.filter((b) => Boolean(b.revealText));
      const picked =
        pranks.length > 0
          ? pranks[Math.floor(Math.random() * pranks.length)]
          : appState.bluffOutcomes[0];
      preview = picked
        ? {
            type: picked.revealText ? 'prank' : 'loss1',
            headline: picked.headline,
            message: picked.message,
            prankButtonText: picked.revealButtonText || 'ნახე განაცხადის ნომერი',
            prankReveal: picked.revealText,
            prizeImages: picked.image ? [picked.image] : undefined,
            allowTreeSpinAction: picked.allowTreeSpinAction,
            timestamp: now,
          }
        : {
            type: 'loss1',
            headline: 'ბლეფ ტექსტები ცარიელია',
            message: 'დაამატე ბლეფ ტექსტი ადმინ პანელიდან.',
            timestamp: now,
          };
    } else {
      // Read LIVE from Admin's current non-prank bluffOutcomes list!
      const losses = appState.bluffOutcomes.filter((b) => !b.revealText);
      const picked =
        losses.length > 0
          ? losses[Math.floor(Math.random() * losses.length)]
          : appState.bluffOutcomes[0];
      preview = picked
        ? {
            type: picked.allowTreeSpinAction ? 'loss3' : 'loss1',
            headline: picked.headline,
            message: picked.message,
            prizeImages: picked.image ? [picked.image] : undefined,
            allowTreeSpinAction: picked.allowTreeSpinAction,
            timestamp: now,
          }
        : {
            type: 'loss3',
            headline: 'ბლეფ ტექსტები ცარიელია',
            message: 'დაამატე ბლეფ ტექსტი ადმინ პანელიდან.',
            timestamp: now,
          };
    }
    setAdminTestMode(true);
    setForcedPreviewOutcome(preview);
    setIsAdminOpen(false);
    setSelectedGift(GIFT_HOTSPOTS[0]);
  };

  // Explicit Admin Save -> pushes ONLY `/v2/config.json` and awaits confirmation!
  const handleSaveAdminConfig = async (next: HolidayAppState): Promise<boolean> => {
    const ok = await saveAdminConfigToCloud(next);
    setCloudConnected(ok);
    setAppState(next);
    return ok;
  };

  const handleResetAll = async () => {
    const fresh = getDefaultState();
    saveLocalCache(fresh);
    setAppState(fresh);
    handleRestoreOrnaments();
    await resetEntireCloudV2(fresh);
  };

  const handleUnlockDevice = async (targetDeviceId: string, targetFp?: string) => {
    const prev = appState.devices[targetDeviceId];
    if (!prev) return;
    const updatedDev = {
      ...prev,
      hasOpenedGift: false,
      opensUsed: 0,
      allowedOpens: Math.max(1, prev.allowedOpens ?? 1),
      retryRequested: false,
      retryMessage: '',
      outcome: undefined,
    };
    const fpKey = targetFp || prev.fingerprint;
    const nextFps = { ...appState.fingerprints };
    if (fpKey) {
      const unlockedFp = {
        fingerprint: fpKey,
        deviceId: targetDeviceId,
        opensUsed: 0,
        allowedOpens: updatedDev.allowedOpens,
        hasOpenedGift: false,
      };
      nextFps[fpKey] = unlockedFp;
      await pushFingerprintLock(unlockedFp);
    }
    await pushDeviceRecord(updatedDev);
    const nextState: HolidayAppState = {
      ...appState,
      devices: { ...appState.devices, [targetDeviceId]: updatedDev },
      fingerprints: nextFps,
    };
    saveLocalCache(nextState);
    setAppState(nextState);
  };

  const handleGrantExtraAttempts = async (
    targetDeviceId: string,
    extra: number,
    targetFp?: string
  ) => {
    const prev = appState.devices[targetDeviceId];
    if (!prev) return;
    const nextAllowed = (prev.allowedOpens ?? 1) + extra;
    const used = prev.opensUsed ?? (prev.hasOpenedGift ? 1 : 0);
    const updatedDev = {
      ...prev,
      allowedOpens: nextAllowed,
      opensUsed: used,
      hasOpenedGift: used >= nextAllowed,
      retryRequested: false,
      retryMessage: '',
    };
    const fpKey = targetFp || prev.fingerprint;
    const nextFps = { ...appState.fingerprints };
    if (fpKey) {
      const updatedFp = {
        ...(nextFps[fpKey] || { fingerprint: fpKey, deviceId: targetDeviceId, opensUsed: used }),
        allowedOpens: nextAllowed,
        hasOpenedGift: used >= nextAllowed,
      };
      nextFps[fpKey] = updatedFp;
      await pushFingerprintLock(updatedFp);
    }
    await pushDeviceRecord(updatedDev);
    const nextState: HolidayAppState = {
      ...appState,
      devices: { ...appState.devices, [targetDeviceId]: updatedDev },
      fingerprints: nextFps,
    };
    saveLocalCache(nextState);
    setAppState(nextState);
  };

  const handleRequestRetry = (message: string) => {
    const clean = message.trim();
    const now = new Date().toISOString();
    setAppState((prev) => {
      const existing = prev.devices[deviceId];
      const updatedDev = existing
        ? {
            ...existing,
            retryRequested: true,
            retryMessage: clean || existing.retryMessage || '',
            retryRequestedAt: now,
            lastSeen: now,
          }
        : {
            deviceId,
            fingerprint,
            deviceModel: getDetailedDeviceModel(),
            firstSeen: now,
            lastSeen: now,
            scanCount: 1,
            hasOpenedGift: true,
            allowedOpens: prev.defaultAllowedOpens ?? 1,
            opensUsed: 1,
            retryRequested: true,
            retryMessage: clean,
            retryRequestedAt: now,
            userAgentShort: getShortUA(),
          };
      const next: HolidayAppState = {
        ...prev,
        devices: { ...prev.devices, [deviceId]: updatedDev },
      };
      saveLocalCache(next);
      void pushDeviceRecord(updatedDev);
      return next;
    });
  };

  const handleRejectRetry = async (targetDeviceId: string) => {
    const prev = appState.devices[targetDeviceId];
    if (!prev) return;
    const updatedDev = {
      ...prev,
      retryRequested: false,
      retryMessage: '',
    };
    await pushDeviceRecord(updatedDev);
    const nextState: HolidayAppState = {
      ...appState,
      devices: { ...appState.devices, [targetDeviceId]: updatedDev },
    };
    saveLocalCache(nextState);
    setAppState(nextState);
  };

  const handleSetDeviceForcedPrize = async (targetDeviceId: string, prizeId: string) => {
    const prev = appState.devices[targetDeviceId];
    if (!prev) return;
    const updatedDev = {
      ...prev,
      forcedPrizeId: prizeId || undefined,
    };
    await pushDeviceRecord(updatedDev);
    const nextState: HolidayAppState = {
      ...appState,
      devices: { ...appState.devices, [targetDeviceId]: updatedDev },
    };
    saveLocalCache(nextState);
    setAppState(nextState);
  };

  const handleDeleteClaim = async (claimId: string) => {
    await deleteClaimRecord(claimId);
    const nextClaims = { ...appState.claims };
    delete nextClaims[claimId];
    const nextState: HolidayAppState = { ...appState, claims: nextClaims };
    saveLocalCache(nextState);
    setAppState(nextState);
  };

  const handleClearAllDevices = async () => {
    await clearCloudDevicesAndClaims(false);
    const nextState: HolidayAppState = {
      ...appState,
      devices: {},
      fingerprints: {},
      totalQrScans: 0,
    };
    saveLocalCache(nextState);
    setAppState(nextState);
  };

  const handleSaveVisitorName = (name: string) => {
    const clean = name.trim();
    if (!clean) return;
    saveVisitorNameLocal(clean);
    const now = new Date().toISOString();
    setAppState((prev) => {
      const existing = prev.devices[deviceId];
      const updatedDev = existing
        ? { ...existing, visitorName: clean, deviceModel: getDetailedDeviceModel(), lastSeen: now }
        : {
            deviceId,
            fingerprint,
            visitorName: clean,
            deviceModel: getDetailedDeviceModel(),
            firstSeen: now,
            lastSeen: now,
            scanCount: 1,
            hasOpenedGift: false,
            allowedOpens: prev.defaultAllowedOpens ?? 1,
            opensUsed: 0,
            userAgentShort: getShortUA(),
          };
      const next = { ...prev, devices: { ...prev.devices, [deviceId]: updatedDev } };
      saveLocalCache(next);
      void pushDeviceRecord(updatedDev);
      return next;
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
          dpr={isMobile ? [1, 1.5] : [1, 2]}
          camera={{ fov: 46, near: 0.05, far: 80, position: [1.5, 3.0, 6.8] }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
          }}
          style={{ touchAction: 'none' }}
          onCreated={({ gl }) => {
            setTimeout(() => setReady(true), 350);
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
              onSelectOrnament={setSelectedOrnament}
              resetSignal={resetSignal}
              findNextSignal={findNextSignal}
              shakeSignal={shakeSignal}
              spinSignal={spinSignal}
              fireworksSignal={fireworksSignal}
              lightingTheme={lightingTheme}
              onSecretDiscover={handleSecretDiscover}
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
        lightingTheme={lightingTheme}
        secretCount={secretFound.length}
        fireworksToast={fireworksToast}
        retryApprovedBanner={retryApprovedBanner}
        isOwnerDevice={isOwnerDevice}
        pendingRetryCount={pendingRetryCount}
        initialVisitorName={getSavedVisitorName()}
        onSaveVisitorName={handleSaveVisitorName}
        onCycleTheme={handleCycleTheme}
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
        previousOutcome={lockInfo.previousOutcome}
        locationNote={appState.locationNote}
        retryRequested={Boolean(currentDevice?.retryRequested)}
        onRequestRetry={handleRequestRetry}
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
        cloudConnected={cloudConnected}
        adminTestMode={adminTestMode}
        onToggleAdminTestMode={() => setAdminTestMode((v) => !v)}
        onPreviewOutcome={handlePreviewOutcome}
        onRestoreOrnaments={handleRestoreOrnaments}
        onClose={() => setIsAdminOpen(false)}
        onSaveConfig={handleSaveAdminConfig}
        onRefreshCloud={refreshFromCloud}
        onResetAll={handleResetAll}
        onUnlockDevice={handleUnlockDevice}
        onGrantExtraAttempts={handleGrantExtraAttempts}
        onRejectRetry={handleRejectRetry}
        onSetDeviceForcedPrize={handleSetDeviceForcedPrize}
        onDeleteClaim={handleDeleteClaim}
        onClearAllDevices={handleClearAllDevices}
        onAdminUnlocked={() => {
          try {
            localStorage.setItem(OWNER_DEVICE_KEY, '1');
          } catch {
            // ignore
          }
          setIsOwnerDevice(true);
        }}
        onHideAdminOnThisDevice={() => {
          try {
            localStorage.removeItem(OWNER_DEVICE_KEY);
          } catch {
            // ignore
          }
          setIsOwnerDevice(false);
          setIsAdminOpen(false);
        }}
        onOpenPoster={() => {
          setIsAdminOpen(false);
          navigate('/qr');
        }}
      />
    </main>
  );
};

export default App;
