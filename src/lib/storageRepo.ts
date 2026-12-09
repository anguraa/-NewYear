import {
  EXACT_COPY,
  INITIAL_BLUFF_OUTCOMES,
  INITIAL_PRIZES,
  TARGET_QR_URL,
} from '../data/holidayData';
import {
  AdminConfig,
  ClaimRecord,
  DeviceRecord,
  DrawOutcome,
  FingerprintLockRecord,
  HolidayAppState,
  PrizeItem,
} from '../types/holiday';
import {
  CloudV2Snapshot,
  pushAdminConfig,
  pushBluffCursor,
  pushClaimRecord,
  pushDeviceRecord,
  pushFingerprintLock,
} from './cloudSync';

const STATE_KEY = 'qr_holiday_state_v2';
const DEVICE_KEY = 'qr_holiday_device_id_v2';
const VISITOR_NAME_KEY = 'qr_holiday_visitor_name_v1';
const LAST_BLUFF_KEY = 'qr_holiday_last_bluff_id_v2';
const BROKEN_KEY = 'qr_holiday_broken_ornaments_v1';
const IDB_NAME = 'qr_holiday_lock_db_v1';
const IDB_STORE = 'kv';

function getCookie(name: string): string | null {
  try {
    const match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
    return match ? decodeURIComponent(match[2]) : null;
  } catch {
    return null;
  }
}

function setCookie(name: string, value: string, days = 365) {
  try {
    const expires = new Date(Date.now() + days * 864e5).toUTCString();
    document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
  } catch {
    // ignore
  }
}

/**
 * Persists deviceId in IndexedDB as a 3rd redundant layer alongside localStorage & cookie
 * so Android in-app QR browsers / Safari ITP cannot easily reset the 1-open limit.
 */
function saveToIndexedDB(key: string, value: string) {
  try {
    if (typeof indexedDB === 'undefined') return;
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => {
      try {
        const db = req.result;
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(value, key);
      } catch {
        // ignore
      }
    };
  } catch {
    // ignore
  }
}

export function readFromIndexedDB(key: string): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onerror = () => resolve(null);
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction(IDB_STORE, 'readonly');
          const getReq = tx.objectStore(IDB_STORE).get(key);
          getReq.onsuccess = () => resolve((getReq.result as string) || null);
          getReq.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      };
    } catch {
      resolve(null);
    }
  });
}

function fnv1aHash(str: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/**
 * Deterministic hardware + browser fingerprint that stays identical even if an Android user
 * opens the QR code in different WebViews, Incognito tabs, or clears cookies!
 */
export function getDeviceFingerprint(): string {
  try {
    const nav = navigator;
    const scr = window.screen;
    let glRenderer = '';
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl') || c.getContext('experimental-webgl');
      if (gl && 'getExtension' in gl) {
        const dbg = (gl as WebGLRenderingContext).getExtension('WEBGL_debug_renderer_info');
        if (dbg) {
          glRenderer = String(
            (gl as WebGLRenderingContext).getParameter(dbg.UNMASKED_RENDERER_WEBGL) || ''
          );
        }
      }
    } catch {
      // ignore
    }

    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const raw = [
      nav.platform || '',
      nav.language || '',
      String(nav.hardwareConcurrency || ''),
      String(nav.maxTouchPoints || ''),
      `${scr.width}x${scr.height}x${scr.colorDepth}`,
      String(Math.round((window.devicePixelRatio || 1) * 100)),
      tz,
      glRenderer,
    ].join('|');

    const h1 = fnv1aHash(raw);
    const h2 = fnv1aHash(raw.split('').reverse().join(''));
    return `fp_${h1}_${h2}`;
  } catch {
    return `fp_fallback`;
  }
}

export function getShortUA(): string {
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
  if (/Android/i.test(ua)) return 'Android';
  return 'Desktop';
}

/**
 * Extracts a detailed human-readable device description (e.g. "Samsung SM-S918B • Android 14 • 384×854"
 * or "iPhone • iOS 18.1 • 393×852") so Admin can easily identify phones even if visitor skips entering a name.
 */
export function getDetailedDeviceModel(): string {
  const ua = navigator.userAgent || '';
  const scr = `${window.screen?.width || 0}×${window.screen?.height || 0}`;

  if (/iPhone/i.test(ua)) {
    const m = ua.match(/OS (\d+[_.\d]*)/i);
    const ver = m ? m[1].replace(/_/g, '.') : '';
    return `iPhone${ver ? ` (iOS ${ver})` : ''} • ${scr}`;
  }
  if (/iPad/i.test(ua)) {
    return `iPad • ${scr}`;
  }
  if (/Android/i.test(ua)) {
    const verMatch = ua.match(/Android\s+([\d.]+)/i);
    const modelMatch = ua.match(/Android\s+[\d.]+;\s*([^;)]+?)(?:\s+Build\/|\))/i);
    const model = modelMatch ? modelMatch[1].trim() : 'Android Phone';
    const ver = verMatch ? `Android ${verMatch[1]}` : 'Android';
    return `${model} • ${ver} • ${scr}`;
  }
  if (/Windows/i.test(ua)) return `Windows PC • ${scr}`;
  if (/Mac OS X/i.test(ua)) return `Mac • ${scr}`;
  return `${getShortUA()} • ${scr}`;
}

/**
 * Uses Client Hints High-Entropy API on Android Chrome to reveal the REAL hardware model
 * (e.g. "SM-S918B", "Pixel 8 Pro", "Redmi Note 13") even when User-Agent is reduced to "K"!
 */
export async function resolveHighEntropyDeviceModel(): Promise<string> {
  const fallback = getDetailedDeviceModel();
  try {
    const navAny = navigator as Navigator & {
      userAgentData?: {
        getHighEntropyValues?: (hints: string[]) => Promise<{
          model?: string;
          platform?: string;
          platformVersion?: string;
        }>;
      };
    };
    if (navAny.userAgentData?.getHighEntropyValues) {
      const info = await navAny.userAgentData.getHighEntropyValues([
        'model',
        'platform',
        'platformVersion',
      ]);
      const model = (info.model || '').trim();
      const plat = (info.platform || '').trim();
      const ver = (info.platformVersion || '').split('.')[0] || '';
      const scr = `${window.screen?.width || 0}×${window.screen?.height || 0}`;
      if (model) {
        return `${model} • ${plat}${ver ? ` ${ver}` : ''} • ${scr}`;
      }
    }
  } catch {
    // ignore
  }
  return fallback;
}

export function getSavedVisitorName(): string {
  try {
    return (localStorage.getItem(VISITOR_NAME_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function saveVisitorNameLocal(name: string) {
  try {
    const clean = name.trim();
    if (clean) localStorage.setItem(VISITOR_NAME_KEY, clean);
    else localStorage.removeItem(VISITOR_NAME_KEY);
  } catch {
    // ignore
  }
}

export function getOrCreateDeviceId(fingerprint?: string): string {
  // Use deterministic hardware fingerprint as canonical deviceId whenever available so
  // 1 physical phone / PC ALWAYS maps to 1 single device record (even across Incognito,
  // QR WebViews, Safari/Chrome, or localhost vs Vercel!).
  if (fingerprint && fingerprint !== 'fp_fallback') {
    try {
      localStorage.setItem(DEVICE_KEY, fingerprint);
    } catch {
      // ignore
    }
    setCookie(DEVICE_KEY, fingerprint);
    saveToIndexedDB(DEVICE_KEY, fingerprint);
    return fingerprint;
  }

  let id: string | null = null;
  try {
    id = localStorage.getItem(DEVICE_KEY) || getCookie(DEVICE_KEY);
  } catch {
    id = getCookie(DEVICE_KEY);
  }
  if (!id) {
    id =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
  try {
    localStorage.setItem(DEVICE_KEY, id);
  } catch {
    // ignore
  }
  setCookie(DEVICE_KEY, id);
  saveToIndexedDB(DEVICE_KEY, id);
  return id;
}

export function extractAdminConfig(state: HolidayAppState): AdminConfig {
  return {
    winProbability: state.winProbability,
    prizes: state.prizes,
    bluffOutcomes: state.bluffOutcomes,
    qrTargetUrl: state.qrTargetUrl,
    locationNote: state.locationNote,
    giveawayPaused: !!state.giveawayPaused,
    defaultAllowedOpens: state.defaultAllowedOpens ?? 1,
    welcomeHeadline: state.welcomeHeadline,
    nextGuaranteedPrizeId: state.nextGuaranteedPrizeId || '',
    configUpdatedAt: state.configUpdatedAt || Date.now(),
  };
}

export function getDefaultState(): HolidayAppState {
  return {
    totalQrScans: 0,
    winProbability: 25,
    prizes: INITIAL_PRIZES.map((p) => ({ ...p, active: true })),
    bluffOutcomes: INITIAL_BLUFF_OUTCOMES.map((b) => ({ ...b })),
    devices: {},
    claims: {},
    fingerprints: {},
    bluffCursor: 0,
    qrTargetUrl: TARGET_QR_URL,
    locationNote: EXACT_COPY.locationDotSeparated,
    giveawayPaused: false,
    defaultAllowedOpens: 1,
    welcomeHeadline: 'გახსენი საჩუქარი ნაძვის ხის ქვეშ და მოიგე პრიზი!',
    configUpdatedAt: 0,
    updatedAt: Date.now(),
  };
}

/**
 * Computes the EXACT live won count for a prize by combining:
 * - Admin manual deductions (`prize.wonCount`)
 * - All real-time claimed records in `/v2/claims` for this `prize.id`
 * Because claims are immutable individual Firebase nodes, stock ALWAYS decrements accurately!
 */
export function getPrizeClaimedCount(prize: PrizeItem, claims: Record<string, ClaimRecord>): number {
  const claimCount = Object.values(claims || {}).filter((c) => c.prizeId === prize.id).length;
  return Math.max(0, (prize.wonCount || 0) + claimCount);
}

export function getPrizeRemainingStock(prize: PrizeItem, claims: Record<string, ClaimRecord>): number {
  return Math.max(0, prize.totalStock - getPrizeClaimedCount(prize, claims));
}

/**
 * Computes total QR scans dynamically from all device records (never lost or overwritten!).
 */
export function computeTotalScans(devices: Record<string, DeviceRecord>): number {
  return Object.values(devices || {}).reduce((sum, d) => sum + (d.scanCount || 1), 0);
}

/**
 * Checks BOTH deviceId AND hardware fingerprint lock so scanning 5 times from the same phone
 * (even across different Android QR apps / WebViews / cookies cleared) is strictly blocked!
 */
export function getEffectiveDeviceLock(
  state: HolidayAppState,
  deviceId: string,
  fingerprint: string
): {
  isLocked: boolean;
  opensUsed: number;
  allowedOpens: number;
  previousOutcome?: DrawOutcome;
} {
  const dev = state.devices[deviceId];
  const fpRec = state.fingerprints[fingerprint];
  const defaultAllowed = Math.max(1, state.defaultAllowedOpens ?? 1);

  const devAllowed = dev?.allowedOpens ?? defaultAllowed;
  const fpAllowed = fpRec?.allowedOpens ?? defaultAllowed;
  // If admin explicitly granted extra opens to either record, honor the higher allowance
  const allowedOpens = Math.max(devAllowed, fpAllowed);

  const devUsed = dev?.opensUsed ?? (dev?.hasOpenedGift ? 1 : 0);
  const fpUsed = fpRec?.opensUsed ?? (fpRec?.hasOpenedGift ? 1 : 0);
  const opensUsed = Math.max(devUsed, fpUsed);

  const isLocked = opensUsed >= allowedOpens;
  const previousOutcome = dev?.outcome || fpRec?.outcome;

  return { isLocked, opensUsed, allowedOpens, previousOutcome };
}

/**
 * Automatically splits the legacy combined `prize-tofita` (which had both cherry & orange images)
 * into two separate prizes: `ტოფიტა (ალუბალი)` and `ტოფიტა (ფორთოხალი)`.
 */
function normalizePrizes(prizes: PrizeItem[]): PrizeItem[] {
  const out: PrizeItem[] = [];
  for (const p of prizes) {
    if (p.id === 'prize-tofita' && p.images && p.images.length >= 2) {
      out.push(
        {
          id: 'prize-tofita-cherry',
          name: 'ტოფიტა (ალუბალი)',
          description: p.description,
          images: ['./assets/prizes/tofita.png'],
          totalStock: p.totalStock || 2,
          wonCount: p.wonCount || 0,
          weight: 14,
          active: p.active !== false,
        },
        {
          id: 'prize-tofita-orange',
          name: 'ტოფიტა (ფორთოხალი)',
          description: p.description,
          images: ['./assets/prizes/tofitaa.png'],
          totalStock: p.totalStock || 2,
          wonCount: 0,
          weight: 14,
          active: p.active !== false,
        }
      );
    } else {
      out.push(p);
    }
  }
  return out;
}

/**
 * Collapses any legacy duplicate device records that share the same hardware fingerprint
 * into 1 single canonical device entry so 1 physical phone = 1 device!
 */
function deduplicateDevicesByFingerprint(
  devices: Record<string, DeviceRecord>
): Record<string, DeviceRecord> {
  const byKey = new Map<string, DeviceRecord>();
  for (const dev of Object.values(devices || {})) {
    if (!dev || !dev.deviceId) continue;
    const key =
      dev.fingerprint && dev.fingerprint !== 'fp_fallback' ? dev.fingerprint : dev.deviceId;
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, dev);
    } else {
      const prevTime = new Date(prev.lastSeen || 0).getTime();
      const curTime = new Date(dev.lastSeen || 0).getTime();
      const newer = curTime >= prevTime ? dev : prev;
      const older = curTime >= prevTime ? prev : dev;
      const canonicalId =
        prev.deviceId === key ? prev.deviceId : dev.deviceId === key ? dev.deviceId : newer.deviceId;
      byKey.set(key, {
        ...older,
        ...newer,
        deviceId: canonicalId,
        firstSeen:
          new Date(older.firstSeen || 0).getTime() <= new Date(newer.firstSeen || 0).getTime()
            ? older.firstSeen
            : newer.firstSeen,
        scanCount: Math.max(prev.scanCount || 1, dev.scanCount || 1),
        opensUsed: Math.max(prev.opensUsed ?? 0, dev.opensUsed ?? 0),
        allowedOpens: Math.max(prev.allowedOpens ?? 1, dev.allowedOpens ?? 1),
        hasOpenedGift: prev.hasOpenedGift || dev.hasOpenedGift,
        outcome: newer.outcome || older.outcome,
        retryRequested: newer.retryRequested || older.retryRequested,
        retryMessage: newer.retryMessage || older.retryMessage,
        forcedPrizeId: newer.forcedPrizeId || older.forcedPrizeId,
        visitorName: newer.visitorName || older.visitorName,
      });
    }
  }
  const out: Record<string, DeviceRecord> = {};
  for (const rec of byKey.values()) {
    out[rec.deviceId] = rec;
  }
  return out;
}

/**
 * Merges a live CloudV2Snapshot from Firebase into local state cleanly.
 * Admin `/v2/config` ALWAYS wins over local defaults so every phone instantly sees Admin edits!
 */
export function mergeCloudSnapshot(
  local: HolidayAppState,
  snap: CloudV2Snapshot
): HolidayAppState {
  const cfg = snap.config;
  const rawDevices = snap.devices && typeof snap.devices === 'object' ? snap.devices : {};
  const claims = snap.claims && typeof snap.claims === 'object' ? snap.claims : {};
  const fingerprints =
    snap.fingerprints && typeof snap.fingerprints === 'object' ? snap.fingerprints : {};
  const bluffCursor = typeof snap.meta?.bluffCursor === 'number' ? snap.meta.bluffCursor : local.bluffCursor;

  // Deduplicate any legacy multi-tab/multi-browser records sharing the same hardware fingerprint
  const mergedDevices: Record<string, DeviceRecord> = deduplicateDevicesByFingerprint(rawDevices);
  const mergedClaims: Record<string, ClaimRecord> = { ...claims };
  const mergedFps: Record<string, FingerprintLockRecord> = { ...fingerprints };

  const next: HolidayAppState = {
    ...local,
    winProbability: cfg ? cfg.winProbability : local.winProbability,
    prizes: normalizePrizes(cfg && Array.isArray(cfg.prizes) ? cfg.prizes : local.prizes),
    bluffOutcomes:
      cfg && Array.isArray(cfg.bluffOutcomes) && cfg.bluffOutcomes.length > 0
        ? cfg.bluffOutcomes
        : local.bluffOutcomes,
    qrTargetUrl: cfg?.qrTargetUrl || local.qrTargetUrl,
    locationNote: cfg?.locationNote || local.locationNote,
    giveawayPaused: cfg ? !!cfg.giveawayPaused : local.giveawayPaused,
    defaultAllowedOpens: cfg?.defaultAllowedOpens ?? local.defaultAllowedOpens ?? 1,
    welcomeHeadline: cfg?.welcomeHeadline || local.welcomeHeadline,
    nextGuaranteedPrizeId: cfg ? (cfg.nextGuaranteedPrizeId || '') : (local.nextGuaranteedPrizeId || ''),
    configUpdatedAt: cfg?.configUpdatedAt ?? local.configUpdatedAt,
    devices: mergedDevices,
    claims: mergedClaims,
    fingerprints: mergedFps,
    bluffCursor,
    totalQrScans: computeTotalScans(mergedDevices),
    updatedAt: Date.now(),
  };

  saveLocalCache(next);
  return next;
}

export function loadLocalCache(): HolidayAppState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw) as Partial<HolidayAppState>;
    const def = getDefaultState();
    const devices = parsed.devices || {};
    return {
      ...def,
      ...parsed,
      prizes: normalizePrizes(
        Array.isArray(parsed.prizes) && parsed.prizes.length > 0 ? parsed.prizes : def.prizes
      ),
      bluffOutcomes:
        Array.isArray(parsed.bluffOutcomes) && parsed.bluffOutcomes.length > 0
          ? parsed.bluffOutcomes
          : def.bluffOutcomes,
      devices,
      claims: parsed.claims || {},
      fingerprints: parsed.fingerprints || {},
      totalQrScans: computeTotalScans(devices),
    };
  } catch {
    return getDefaultState();
  }
}

export function saveLocalCache(state: HolidayAppState) {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // Gracefully ignore QuotaExceededError on mobile WebViews
  }
}

const VISIT_SESSION_KEY = 'qr_holiday_visit_counted_v1';
const SCAN_COOLDOWN_MS = 10 * 60 * 1000; // 10 min cooldown so F5 refreshes NEVER inflate scan count

/**
 * Records a device visit by writing ONLY `/v2/devices/{deviceId}.json` (atomic — never touches config or other devices!).
 * Deduplicates by hardware fingerprint AND ignores rapid page refreshes so scan counts are 100% real!
 */
export async function recordDeviceVisitAtomic(
  state: HolidayAppState,
  deviceId: string,
  fingerprint: string
): Promise<HolidayAppState> {
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const existing =
    state.devices[deviceId] ||
    Object.values(state.devices || {}).find(
      (d) => fingerprint !== 'fp_fallback' && d.fingerprint === fingerprint
    );
  const fpExisting = state.fingerprints[fingerprint];
  const defaultAllowed = Math.max(1, state.defaultAllowedOpens ?? 1);

  const savedName = getSavedVisitorName();
  const detailedModel = await resolveHighEntropyDeviceModel();

  let alreadyCountedInSession = false;
  try {
    alreadyCountedInSession = sessionStorage.getItem(VISIT_SESSION_KEY) === '1';
    sessionStorage.setItem(VISIT_SESSION_KEY, '1');
  } catch {
    // ignore
  }

  const lastSeenMs = existing?.lastSeen ? new Date(existing.lastSeen).getTime() : 0;
  const withinCooldown = lastSeenMs > 0 && nowMs - lastSeenMs < SCAN_COOLDOWN_MS;
  const shouldIncrementScan = !existing || (!alreadyCountedInSession && !withinCooldown);

  const canonicalId = existing?.deviceId || deviceId;

  const updatedDevice: DeviceRecord = existing
    ? {
        ...existing,
        deviceId: canonicalId,
        fingerprint,
        visitorName: savedName || existing.visitorName,
        deviceModel: detailedModel,
        lastSeen: now,
        scanCount: shouldIncrementScan
          ? (existing.scanCount || 1) + 1
          : Math.max(1, existing.scanCount || 1),
        allowedOpens: existing.allowedOpens ?? defaultAllowed,
        opensUsed: existing.opensUsed ?? (existing.hasOpenedGift ? 1 : 0),
        userAgentShort: getShortUA(),
      }
    : {
        deviceId: canonicalId,
        fingerprint,
        visitorName: savedName || undefined,
        deviceModel: detailedModel,
        firstSeen: now,
        lastSeen: now,
        scanCount: 1,
        hasOpenedGift: fpExisting ? fpExisting.opensUsed >= fpExisting.allowedOpens : false,
        allowedOpens: fpExisting?.allowedOpens ?? defaultAllowed,
        opensUsed: fpExisting?.opensUsed ?? 0,
        outcome: fpExisting?.outcome,
        userAgentShort: getShortUA(),
      };

  const nextDevices = deduplicateDevicesByFingerprint({
    ...state.devices,
    [canonicalId]: updatedDevice,
  });
  const nextState: HolidayAppState = {
    ...state,
    devices: nextDevices,
    totalQrScans: computeTotalScans(nextDevices),
    updatedAt: nowMs,
  };

  saveLocalCache(nextState);
  void pushDeviceRecord(updatedDevice);
  return nextState;
}

/**
 * Executes a gift draw using live remaining stock & anti-repeat bluff rotation.
 * Immediately locks BOTH `/v2/devices/{deviceId}` AND `/v2/fingerprints/{fp}` in Firebase!
 */
export function executeGiftDrawAtomic(
  state: HolidayAppState,
  deviceId: string,
  fingerprint: string
): { nextState: HolidayAppState; outcome: DrawOutcome } {
  const now = new Date().toISOString();
  const prevDevice = state.devices[deviceId];

  // Check if Admin assigned a GUARANTEED prize (either specifically to THIS device or globally for next open!)
  const forcedId = prevDevice?.forcedPrizeId || state.nextGuaranteedPrizeId || '';
  const forcedPrize = forcedId
    ? state.prizes.find((p) => p.id === forcedId && getPrizeRemainingStock(p, state.claims) > 0) ||
      state.prizes.find((p) => p.id === forcedId)
    : undefined;
  const usedGlobalForced = !prevDevice?.forcedPrizeId && Boolean(forcedPrize && state.nextGuaranteedPrizeId);

  const activeAvailablePrizes = state.prizes.filter(
    (p) => p.active !== false && getPrizeRemainingStock(p, state.claims) > 0
  );

  const roll = Math.random() * 100;
  const shouldWin =
    Boolean(forcedPrize) ||
    (!state.giveawayPaused && roll < state.winProbability && activeAvailablePrizes.length > 0);

  let outcome: DrawOutcome;
  let nextBluffCursor = state.bluffCursor || 0;

  if (shouldWin) {
    let chosen = forcedPrize || activeAvailablePrizes[0];
    if (!forcedPrize) {
      const totalWeight = activeAvailablePrizes.reduce(
        (sum, p) => sum + Math.max(1, p.weight ?? 15),
        0
      );
      let pick = Math.random() * totalWeight;
      for (const p of activeAvailablePrizes) {
        pick -= Math.max(1, p.weight ?? 15);
        if (pick <= 0) {
          chosen = p;
          break;
        }
      }
    }

    outcome = {
      type: 'win',
      prizeId: chosen.id,
      prizeName: chosen.name,
      prizeDescription: chosen.description,
      prizeImages: chosen.images,
      claimStatus: 'pending',
      headline: `გილოცავ! შენ მოიგე — ${chosen.name} 🎉`,
      message: EXACT_COPY.winDelivery,
      timestamp: now,
    };
  } else {
    // Anti-Repeat Fair Rotation across all bluff/joke outcomes!
    const pool =
      state.bluffOutcomes && state.bluffOutcomes.length > 0
        ? state.bluffOutcomes
        : INITIAL_BLUFF_OUTCOMES;

    let lastSeenBluffId = '';
    try {
      lastSeenBluffId = localStorage.getItem(LAST_BLUFF_KEY) || '';
    } catch {
      // ignore
    }

    let idx = nextBluffCursor % pool.length;
    if (pool.length > 1 && pool[idx].id === lastSeenBluffId) {
      idx = (idx + 1) % pool.length;
    }
    const picked = pool[idx];
    nextBluffCursor = (idx + 1) % pool.length;

    try {
      localStorage.setItem(LAST_BLUFF_KEY, picked.id);
    } catch {
      // ignore
    }
    void pushBluffCursor(nextBluffCursor);

    if (picked.revealText) {
      outcome = {
        type: 'prank',
        headline: picked.headline,
        message: picked.message,
        prankButtonText: picked.revealButtonText || 'ნახე განაცხადის ნომერი',
        prankReveal: picked.revealText,
        prizeImages: picked.image ? [picked.image] : undefined,
        allowTreeSpinAction: picked.allowTreeSpinAction,
        timestamp: now,
      };
    } else {
      outcome = {
        type: picked.allowTreeSpinAction ? 'loss3' : 'loss1',
        headline: picked.headline,
        message: picked.message,
        prizeImages: picked.image ? [picked.image] : undefined,
        allowTreeSpinAction: picked.allowTreeSpinAction,
        timestamp: now,
      };
    }
  }

  const lockInfo = getEffectiveDeviceLock(state, deviceId, fingerprint);
  const nextUsed = lockInfo.opensUsed + 1;
  const allowed = lockInfo.allowedOpens;
  const isNowLocked = nextUsed >= allowed;

  const updatedDevice: DeviceRecord = {
    ...(prevDevice || {
      deviceId,
      firstSeen: now,
      lastSeen: now,
      scanCount: 1,
      userAgentShort: getShortUA(),
    }),
    fingerprint,
    lastSeen: now,
    allowedOpens: allowed,
    opensUsed: nextUsed,
    hasOpenedGift: isNowLocked,
    openedAt: now,
    outcome,
    // Clear one-shot forced prize & retry request once the user draws!
    forcedPrizeId: '',
    retryRequested: false,
    retryMessage: '',
  };

  const updatedFpLock: FingerprintLockRecord = {
    fingerprint,
    deviceId,
    opensUsed: nextUsed,
    allowedOpens: allowed,
    hasOpenedGift: isNowLocked,
    lastOpenedAt: now,
    outcome,
  };

  const nextDevices = { ...state.devices, [deviceId]: updatedDevice };
  const nextFps = { ...state.fingerprints, [fingerprint]: updatedFpLock };

  const nextState: HolidayAppState = {
    ...state,
    nextGuaranteedPrizeId: usedGlobalForced ? '' : state.nextGuaranteedPrizeId,
    bluffCursor: nextBluffCursor,
    devices: nextDevices,
    fingerprints: nextFps,
    totalQrScans: computeTotalScans(nextDevices),
    updatedAt: Date.now(),
  };

  saveLocalCache(nextState);
  void pushDeviceRecord(updatedDevice);
  void pushFingerprintLock(updatedFpLock);
  if (usedGlobalForced) {
    void saveAdminConfigToCloud(nextState);
  }

  return { nextState, outcome };
}

/**
 * Officially claims a won prize by writing an immutable `/v2/claims/{claimId}` record in Firebase.
 * Remaining stock immediately decrements across EVERY phone in real time!
 */
export function claimWonPrizeAtomic(
  state: HolidayAppState,
  deviceId: string,
  fingerprint: string,
  prizeId: string
): HolidayAppState {
  const prevDev = state.devices[deviceId];
  if (prevDev?.outcome?.claimStatus === 'claimed') return state;

  const prize = state.prizes.find((p) => p.id === prizeId);
  const now = new Date().toISOString();
  const claimId = `clm_${deviceId.slice(0, 8)}_${Date.now()}`;

  const claim: ClaimRecord = {
    id: claimId,
    prizeId,
    prizeName: prize?.name || prevDev?.outcome?.prizeName || 'საჩუქარი',
    deviceId,
    visitorName: getSavedVisitorName() || prevDev?.visitorName,
    deviceModel: prevDev?.deviceModel || getDetailedDeviceModel(),
    fingerprint,
    userAgentShort: prevDev?.userAgentShort || getShortUA(),
    timestamp: now,
  };

  const updatedOutcome: DrawOutcome | undefined = prevDev?.outcome
    ? { ...prevDev.outcome, claimStatus: 'claimed' }
    : undefined;

  const updatedDevice: DeviceRecord | undefined = prevDev
    ? { ...prevDev, outcome: updatedOutcome }
    : undefined;

  const prevFp = state.fingerprints[fingerprint];
  const updatedFp: FingerprintLockRecord | undefined = prevFp
    ? { ...prevFp, outcome: updatedOutcome }
    : undefined;

  const nextState: HolidayAppState = {
    ...state,
    claims: { ...state.claims, [claimId]: claim },
    devices: updatedDevice ? { ...state.devices, [deviceId]: updatedDevice } : state.devices,
    fingerprints: updatedFp ? { ...state.fingerprints, [fingerprint]: updatedFp } : state.fingerprints,
    updatedAt: Date.now(),
  };

  saveLocalCache(nextState);
  void pushClaimRecord(claim);
  if (updatedDevice) void pushDeviceRecord(updatedDevice);
  if (updatedFp) void pushFingerprintLock(updatedFp);

  return nextState;
}

export function declineWonPrizeAtomic(
  state: HolidayAppState,
  deviceId: string,
  fingerprint: string
): HolidayAppState {
  const prevDev = state.devices[deviceId];
  if (!prevDev || !prevDev.outcome) return state;

  const updatedOutcome: DrawOutcome = { ...prevDev.outcome, claimStatus: 'declined' };
  const updatedDevice: DeviceRecord = { ...prevDev, outcome: updatedOutcome };
  const prevFp = state.fingerprints[fingerprint];
  const updatedFp = prevFp ? { ...prevFp, outcome: updatedOutcome } : undefined;

  const nextState: HolidayAppState = {
    ...state,
    devices: { ...state.devices, [deviceId]: updatedDevice },
    fingerprints: updatedFp ? { ...state.fingerprints, [fingerprint]: updatedFp } : state.fingerprints,
    updatedAt: Date.now(),
  };

  saveLocalCache(nextState);
  void pushDeviceRecord(updatedDevice);
  if (updatedFp) void pushFingerprintLock(updatedFp);

  return nextState;
}

/**
 * Admin-only explicit Save to Firebase `/v2/config.json` (awaits server confirmation!).
 */
export async function saveAdminConfigToCloud(state: HolidayAppState): Promise<boolean> {
  const cfg = extractAdminConfig(state);
  const stamped: HolidayAppState = {
    ...state,
    configUpdatedAt: Date.now(),
    updatedAt: Date.now(),
  };
  saveLocalCache(stamped);
  return pushAdminConfig({ ...cfg, configUpdatedAt: stamped.configUpdatedAt! });
}

export function loadBrokenOrnaments(): string[] {
  try {
    const raw = localStorage.getItem(BROKEN_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function saveBrokenOrnaments(ids: string[]) {
  try {
    localStorage.setItem(BROKEN_KEY, JSON.stringify(ids));
  } catch {
    // ignore
  }
}
