import {
  EXACT_COPY,
  INITIAL_BLUFF_OUTCOMES,
  INITIAL_PRIZES,
  TARGET_QR_URL,
} from '../data/holidayData';
import { DeviceRecord, DrawOutcome, HolidayAppState } from '../types/holiday';
import { pushCloudState } from './cloudSync';

const STATE_KEY = 'qr_holiday_state_v1';
const DEVICE_KEY = 'qr_holiday_device_id_v1';
const BROKEN_KEY = 'qr_holiday_broken_ornaments_v1';

function getCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
  return match ? decodeURIComponent(match[2]) : null;
}

function setCookie(name: string, value: string, days = 365) {
  const expires = new Date(Date.now() + days * 864e5).toUTCString();
  document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
}

export function getOrCreateDeviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY) || getCookie(DEVICE_KEY);
  if (!id) {
    id =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
  localStorage.setItem(DEVICE_KEY, id);
  setCookie(DEVICE_KEY, id);
  return id;
}

export function getDefaultState(): HolidayAppState {
  return {
    totalQrScans: 0,
    winProbability: 22,
    prizes: INITIAL_PRIZES.map((p) => ({ ...p })),
    bluffOutcomes: INITIAL_BLUFF_OUTCOMES.map((b) => ({ ...b })),
    devices: {},
    qrTargetUrl: TARGET_QR_URL,
    locationNote: EXACT_COPY.locationDotSeparated,
    updatedAt: Date.now(),
  };
}

const DEFAULT_WEIGHTS: Record<string, number> = Object.fromEntries(
  INITIAL_PRIZES.map((p) => [p.id, p.weight])
);

export function loadAppState(): HolidayAppState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw) as HolidayAppState;
    const rawPrizes = parsed.prizes?.length ? parsed.prizes : INITIAL_PRIZES;

    // Migrate old combined "როშენი მარილიანი მიწისთხილი" into two separate prizes + backfill weights
    const migratedPrizes: typeof INITIAL_PRIZES = [];
    for (const p of rawPrizes) {
      if (p.id === 'prize-roshen-peanut') {
        migratedPrizes.push(
          {
            id: 'prize-roshen',
            name: 'როშენი',
            images: ['./assets/prizes/roshen.png'],
            totalStock: p.totalStock || 2,
            wonCount: Math.min(p.wonCount || 0, p.totalStock || 2),
            weight: 10,
          },
          {
            id: 'prize-peanut',
            name: 'მარილიანი მიწისთხილი',
            images: ['./assets/prizes/peanut.png'],
            totalStock: p.totalStock || 2,
            wonCount: 0,
            weight: 18,
          }
        );
      } else {
        migratedPrizes.push({
          ...p,
          weight: typeof p.weight === 'number' && p.weight > 0 ? p.weight : DEFAULT_WEIGHTS[p.id] ?? 15,
          images: p.images.map((img) =>
            img.startsWith('./assets/prizes/') && img.endsWith('.jpg')
              ? img.replace(/\.jpg$/, '.png')
              : img
          ),
        });
      }
    }

    const migratedLocation =
      !parsed.locationNote || parsed.locationNote.includes('სად . ამ მისამართზე')
        ? EXACT_COPY.locationDotSeparated
        : parsed.locationNote;
    return {
      ...getDefaultState(),
      ...parsed,
      prizes: migratedPrizes,
      bluffOutcomes:
        parsed.bluffOutcomes?.length ? parsed.bluffOutcomes : INITIAL_BLUFF_OUTCOMES.map((b) => ({ ...b })),
      locationNote: migratedLocation,
      devices: parsed.devices || {},
    };
  } catch {
    return getDefaultState();
  }
}

export function saveAppState(state: HolidayAppState, syncCloud = true) {
  const stamped: HolidayAppState = { ...state, updatedAt: Date.now() };
  localStorage.setItem(STATE_KEY, JSON.stringify(stamped));
  if (syncCloud) {
    void pushCloudState(stamped);
  }
}

export function recordDeviceVisit(state: HolidayAppState, deviceId: string): HolidayAppState {
  const now = new Date().toISOString();
  const existing = state.devices[deviceId];
  const ua = navigator.userAgent || '';
  const uaShort = /iPhone|iPad/i.test(ua)
    ? 'iOS'
    : /Android/i.test(ua)
    ? 'Android'
    : 'Desktop';

  const updatedDevice: DeviceRecord = existing
    ? {
        ...existing,
        lastSeen: now,
        scanCount: existing.scanCount + 1,
        allowedOpens: existing.allowedOpens ?? 1,
        opensUsed: existing.opensUsed ?? (existing.hasOpenedGift ? 1 : 0),
      }
    : {
        deviceId,
        firstSeen: now,
        lastSeen: now,
        scanCount: 1,
        hasOpenedGift: false,
        allowedOpens: 1,
        opensUsed: 0,
        userAgentShort: uaShort,
      };

  const next: HolidayAppState = {
    ...state,
    totalQrScans: state.totalQrScans + 1,
    devices: {
      ...state.devices,
      [deviceId]: updatedDevice,
    },
  };
  saveAppState(next);
  return next;
}

export function executeGiftDraw(
  state: HolidayAppState,
  deviceId: string
): { nextState: HolidayAppState; outcome: DrawOutcome } {
  const now = new Date().toISOString();
  const availablePrizes = state.prizes.filter((p) => p.totalStock - p.wonCount > 0);
  const roll = Math.random() * 100;
  const shouldWin = roll < state.winProbability && availablePrizes.length > 0;

  let outcome: DrawOutcome;
  let nextPrizes = state.prizes;

  if (shouldWin) {
    // Weighted pick by configured prize drop weight (cheaper = higher weight, pricier = lower weight)
    const totalWeight = availablePrizes.reduce(
      (sum, p) => sum + Math.max(1, p.weight ?? 15),
      0
    );
    let pick = Math.random() * totalWeight;
    let chosen = availablePrizes[0];
    for (const p of availablePrizes) {
      pick -= Math.max(1, p.weight ?? 15);
      if (pick <= 0) {
        chosen = p;
        break;
      }
    }

    // IMPORTANT: Do NOT decrement stock yet!
    // Stock is only decremented when the user clicks "საჩუქრის აღება" (claimWonPrize).
    // If they click "არ მინდა, სხვას დავუტოვებ", stock stays available for the next participant!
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
    // Rotate infinitely across all configured Bluff / Joke / Prank outcomes (editable in Admin Panel!)
    const pool =
      state.bluffOutcomes && state.bluffOutcomes.length > 0
        ? state.bluffOutcomes
        : INITIAL_BLUFF_OUTCOMES;
    const picked = pool[Math.floor(Math.random() * pool.length)];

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

  const prevDevice = state.devices[deviceId];
  const prevAllowed = prevDevice?.allowedOpens ?? 1;
  const nextUsed = (prevDevice?.opensUsed ?? (prevDevice?.hasOpenedGift ? 1 : 0)) + 1;
  const updatedDevice: DeviceRecord = {
    ...(prevDevice || {
      deviceId,
      firstSeen: now,
      lastSeen: now,
      scanCount: 1,
      userAgentShort: 'Phone',
    }),
    lastSeen: now,
    allowedOpens: prevAllowed,
    opensUsed: nextUsed,
    hasOpenedGift: nextUsed >= prevAllowed,
    openedAt: now,
    outcome,
  };

  const nextState: HolidayAppState = {
    ...state,
    prizes: nextPrizes,
    devices: {
      ...state.devices,
      [deviceId]: updatedDevice,
    },
  };
  saveAppState(nextState);
  return { nextState, outcome };
}

/**
 * Officially claims a won prize and decrements its remaining stock by 1.
 */
export function claimWonPrize(
  state: HolidayAppState,
  deviceId: string,
  prizeId: string
): HolidayAppState {
  const prevDev = state.devices[deviceId];
  // Prevent double-claiming the same win
  if (prevDev?.outcome?.claimStatus === 'claimed') return state;

  const nextPrizes = state.prizes.map((p) =>
    p.id === prizeId && p.wonCount < p.totalStock
      ? { ...p, wonCount: p.wonCount + 1 }
      : p
  );

  const nextDevices = prevDev
    ? {
        ...state.devices,
        [deviceId]: {
          ...prevDev,
          outcome: prevDev.outcome
            ? { ...prevDev.outcome, claimStatus: 'claimed' as const }
            : prevDev.outcome,
        },
      }
    : state.devices;

  const nextState: HolidayAppState = {
    ...state,
    prizes: nextPrizes,
    devices: nextDevices,
  };
  saveAppState(nextState);
  return nextState;
}

/**
 * Declines a won prize ("არ მინდა, სხვას დავუტოვებ") — keeps stock intact for the next player!
 */
export function declineWonPrize(
  state: HolidayAppState,
  deviceId: string
): HolidayAppState {
  const prevDev = state.devices[deviceId];
  if (!prevDev || !prevDev.outcome) return state;

  const nextState: HolidayAppState = {
    ...state,
    devices: {
      ...state.devices,
      [deviceId]: {
        ...prevDev,
        outcome: { ...prevDev.outcome, claimStatus: 'declined' as const },
      },
    },
  };
  saveAppState(nextState);
  return nextState;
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
  localStorage.setItem(BROKEN_KEY, JSON.stringify(ids));
}
