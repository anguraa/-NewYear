/// <reference types="vite/client" />
import { HolidayAppState } from '../types/holiday';

const CLOUD_URL_KEY = 'qr_holiday_cloud_db_url_v1';
const DEFAULT_CLOUD_DB_URL =
  'https://newyear-qr-default-rtdb.europe-west1.firebasedatabase.app';

/**
 * Lightweight zero-dependency Cloud Sync using Firebase Realtime Database REST API.
 * Connected by default to `https://newyear-qr-default-rtdb.europe-west1.firebasedatabase.app`
 * so EVERY phone automatically shares one live depletable prize inventory, bluff pool,
 * QR scan counter, and device attempt limits in real time!
 */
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

export async function fetchCloudState(): Promise<HolidayAppState | null> {
  const base = getCloudDbUrl();
  if (!base) return null;
  try {
    const res = await fetch(`${base}/holiday_state.json`, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as HolidayAppState | null;
    if (!data || typeof data !== 'object' || !Array.isArray(data.prizes)) return null;
    return data;
  } catch {
    return null;
  }
}

export async function pushCloudState(state: HolidayAppState): Promise<boolean> {
  const base = getCloudDbUrl();
  if (!base) return false;
  try {
    const payload: HolidayAppState = {
      ...state,
      updatedAt: Date.now(),
    };
    const res = await fetch(`${base}/holiday_state.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}
