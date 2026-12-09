export interface PrizeItem {
  id: string;
  name: string;
  description?: string;
  images: string[];
  totalStock: number;
  wonCount: number;
  /** Relative drop weight (higher = more common, lower = pricier/rarer) */
  weight: number;
  /** Admin can temporarily hide/disable a prize without deleting it */
  active?: boolean;
}

export interface BluffOutcomeItem {
  id: string;
  headline: string;
  message: string;
  revealButtonText?: string;
  revealText?: string;
  image?: string;
  allowTreeSpinAction?: boolean;
}

export interface RoomGalleryItem {
  id: string;
  type: 'image' | 'video';
  src: string;
  title: string;
}

export type OutcomeType = 'win' | 'prank' | 'loss1' | 'loss2' | 'loss3';

export interface DrawOutcome {
  type: OutcomeType;
  prizeId?: string;
  prizeName?: string;
  prizeDescription?: string;
  prizeImages?: string[];
  claimStatus?: 'pending' | 'claimed' | 'declined';
  headline: string;
  message: string;
  prankButtonText?: string;
  prankReveal?: string;
  allowTreeSpinAction?: boolean;
  timestamp: string;
}

export interface DeviceRecord {
  deviceId: string;
  fingerprint?: string;
  visitorName?: string;
  deviceModel?: string;
  firstSeen: string;
  lastSeen: string;
  scanCount: number;
  hasOpenedGift: boolean;
  allowedOpens?: number;
  opensUsed?: number;
  openedAt?: string;
  outcome?: DrawOutcome;
  userAgentShort: string;
  /** User requested +1 extra open after losing / locking */
  retryRequested?: boolean;
  retryMessage?: string;
  retryRequestedAt?: string;
  /** Admin-assigned guaranteed prize for THIS specific phone's next draw */
  forcedPrizeId?: string;
}

export interface ClaimRecord {
  id: string;
  prizeId: string;
  prizeName: string;
  deviceId: string;
  visitorName?: string;
  deviceModel?: string;
  fingerprint?: string;
  userAgentShort: string;
  timestamp: string;
}

export interface FingerprintLockRecord {
  fingerprint: string;
  deviceId: string;
  opensUsed: number;
  allowedOpens: number;
  hasOpenedGift: boolean;
  lastOpenedAt?: string;
  outcome?: DrawOutcome;
}

export interface FriendOrnament {
  id: string;
  index: number;
  label: string;
  image: string;
  y: number;
  radius: number;
  angle: number;
  baubleColor: string;
  size: number;
}

export interface BreakableOrnament {
  id: string;
  y: number;
  radius: number;
  angle: number;
  color: string;
  accent: string;
  size: number;
}

export interface GiftHotspot {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  ribbonColor: string;
  boxColor: string;
}

/**
 * Admin-managed configuration stored exclusively at `/config.json` in Firebase RTDB.
 * Regular visitor phones NEVER write to `/config.json`, eliminating overwrites!
 */
export interface AdminConfig {
  winProbability: number;
  prizes: PrizeItem[];
  bluffOutcomes: BluffOutcomeItem[];
  qrTargetUrl: string;
  locationNote: string;
  giveawayPaused?: boolean;
  defaultAllowedOpens?: number;
  welcomeHeadline?: string;
  /** Optional one-shot global guaranteed prize for the very next gift draw */
  nextGuaranteedPrizeId?: string;
  configUpdatedAt: number;
}

export interface HolidayAppState {
  totalQrScans: number;
  winProbability: number;
  prizes: PrizeItem[];
  bluffOutcomes: BluffOutcomeItem[];
  devices: Record<string, DeviceRecord>;
  claims: Record<string, ClaimRecord>;
  fingerprints: Record<string, FingerprintLockRecord>;
  bluffCursor: number;
  qrTargetUrl: string;
  locationNote: string;
  giveawayPaused?: boolean;
  defaultAllowedOpens?: number;
  welcomeHeadline?: string;
  nextGuaranteedPrizeId?: string;
  configUpdatedAt?: number;
  updatedAt?: number;
}
