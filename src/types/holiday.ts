export interface PrizeItem {
  id: string;
  name: string;
  description?: string;
  images: string[];
  totalStock: number;
  wonCount: number;
  /** Relative drop weight (higher = more common, lower = pricier/rarer) */
  weight: number;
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
  firstSeen: string;
  lastSeen: string;
  scanCount: number;
  hasOpenedGift: boolean;
  allowedOpens?: number; // Default 1; admin can grant +1 / +3 extra attempts!
  opensUsed?: number;
  openedAt?: string;
  outcome?: DrawOutcome;
  userAgentShort: string;
}

export interface FriendOrnament {
  id: string;
  index: number;
  label: string;
  image: string;
  // 3D Conical tree coordinates for true 360° rotation!
  y: number; // vertical % on tree (28% top -> 72% bottom)
  radius: number; // horizontal orbit radius % matching tree width at y
  angle: number; // initial angle in radians (0..2PI)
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

export interface HolidayAppState {
  totalQrScans: number;
  winProbability: number;
  prizes: PrizeItem[];
  bluffOutcomes: BluffOutcomeItem[];
  devices: Record<string, DeviceRecord>;
  qrTargetUrl: string;
  locationNote: string;
  updatedAt?: number;
}
