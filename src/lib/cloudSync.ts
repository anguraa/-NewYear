/// <reference types="vite/client" />
import {
  AdminConfig,
  ClaimRecord,
  DeviceRecord,
  FingerprintLockRecord,
  HolidayAppState,
} from '../types/holiday';

const CLOUD_URL_KEY = 'qr_holiday_cloud_db_url_v1';
const DEFAULT_CLOUD_DB_URL =
  'https://newyear-qr-default-rtdb.europe-west1.firebasedatabase.app';

export function getCloudDbUrl(): string {
  const envUrl = (import.meta.env.VITE_FIREBASE_DB_URL as string | undefined)?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, '');
  try {
    const saved = (localStorage.getItem(CLOUD_URL_KEY) || '').trim().replace(/\/+$/, '');
    if (saved) return saved;
  } catch {
    // ignore
  }
  return DEFAULT_CLOUD_DB_URL;
}

export function setCloudDbUrl(url: string) {
  const clean = url.trim().replace(/\/+$/, '');
  try {
    if (clean) localStorage.setItem(CLOUD_URL_KEY, clean);
    else localStorage.removeItem(CLOUD_URL_KEY);
  } catch {
    // ignore
  }
}

/**
 * Granular Firebase Realtime Database v2 schema (`/v2/`):
 * - `/v2/config.json`              -> Written ONLY by Admin Panel (prizes, win%, bluffs, pause, address)
 * - `/v2/devices/{deviceId}.json`  -> Each phone writes ONLY its own device record (ZERO cross-phone overwrites!)
 * - `/v2/fingerprints/{fp}.json`   -> Deterministic hardware fingerprint lock (blocks multi-scan on same phone!)
 * - `/v2/claims/{claimId}.json`    -> Immutable prize claim records (live accurate stock deduction across all phones!)
 * - `/v2/meta/bluffCursor.json`    -> Global anti-repeat rotation index for bluff/joke texts
 */
export interface CloudV2Snapshot {
  config?: AdminConfig | null;
  devices?: Record<string, DeviceRecord> | null;
  fingerprints?: Record<string, FingerprintLockRecord> | null;
  claims?: Record<string, ClaimRecord> | null;
  meta?: { bluffCursor?: number } | null;
}

async function fetchJson<T>(url: string, init?: RequestInit, timeoutMs = 6500): Promise<T | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      ...init,
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchCloudV2Snapshot(): Promise<CloudV2Snapshot | null> {
  const base = getCloudDbUrl();
  if (!base) return null;
  const data = await fetchJson<CloudV2Snapshot>(`${base}/v2.json`);
  if (!data || typeof data !== 'object') return null;
  return data;
}

export async function pushAdminConfig(config: AdminConfig): Promise<boolean> {
  const base = getCloudDbUrl();
  if (!base) return false;
  const payload: AdminConfig = {
    ...config,
    configUpdatedAt: Date.now(),
  };
  const res = await fetchJson(`${base}/v2/config.json`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res !== null;
}

export async function pushDeviceRecord(device: DeviceRecord): Promise<boolean> {
  const base = getCloudDbUrl();
  if (!base || !device.deviceId) return false;
  const safeId = encodeURIComponent(device.deviceId);
  const res = await fetchJson(`${base}/v2/devices/${safeId}.json`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(device),
  });
  return res !== null;
}

export async function pushFingerprintLock(lock: FingerprintLockRecord): Promise<boolean> {
  const base = getCloudDbUrl();
  if (!base || !lock.fingerprint) return false;
  const safeFp = encodeURIComponent(lock.fingerprint);
  const res = await fetchJson(`${base}/v2/fingerprints/${safeFp}.json`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(lock),
  });
  return res !== null;
}

export async function pushClaimRecord(claim: ClaimRecord): Promise<boolean> {
  const base = getCloudDbUrl();
  if (!base || !claim.id) return false;
  const safeId = encodeURIComponent(claim.id);
  const res = await fetchJson(`${base}/v2/claims/${safeId}.json`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(claim),
  });
  return res !== null;
}

export async function deleteClaimRecord(claimId: string): Promise<boolean> {
  const base = getCloudDbUrl();
  if (!base || !claimId) return false;
  const safeId = encodeURIComponent(claimId);
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(`${base}/v2/claims/${safeId}.json`, {
      method: 'DELETE',
      signal: controller.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function pushBluffCursor(cursor: number): Promise<boolean> {
  const base = getCloudDbUrl();
  if (!base) return false;
  const res = await fetchJson(`${base}/v2/meta/bluffCursor.json`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cursor),
  });
  return res !== null;
}

export async function clearCloudDevicesAndClaims(resetClaims = false): Promise<boolean> {
  const base = getCloudDbUrl();
  if (!base) return false;
  try {
    await fetch(`${base}/v2/devices.json`, { method: 'DELETE' });
    await fetch(`${base}/v2/fingerprints.json`, { method: 'DELETE' });
    if (resetClaims) {
      await fetch(`${base}/v2/claims.json`, { method: 'DELETE' });
    }
    return true;
  } catch {
    return false;
  }
}

export async function resetEntireCloudV2(state: HolidayAppState): Promise<boolean> {
  const base = getCloudDbUrl();
  if (!base) return false;
  const payload: CloudV2Snapshot = {
    config: {
      winProbability: state.winProbability,
      prizes: state.prizes,
      bluffOutcomes: state.bluffOutcomes,
      qrTargetUrl: state.qrTargetUrl,
      locationNote: state.locationNote,
      giveawayPaused: !!state.giveawayPaused,
      defaultAllowedOpens: state.defaultAllowedOpens ?? 1,
      welcomeHeadline: state.welcomeHeadline,
      configUpdatedAt: Date.now(),
    },
    devices: {},
    fingerprints: {},
    claims: {},
    meta: { bluffCursor: 0 },
  };
  const res = await fetchJson(`${base}/v2.json`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res !== null;
}
