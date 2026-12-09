export interface PhotoOrnamentData {
  id: number;
  photoUrl: string;
  title: string;
  position: [number, number, number];
  outwardNormal: [number, number, number];
  radius: number;
  baseColor: string;
  accentColor: string;
  pattern: 0 | 1 | 2;
  roughness: number;
  metalness: number;
}

export interface TreeDimensions {
  treePosition: [number, number, number];
  treeHeight: number;
  baseY: number;
  maxRadius: number;
}

export const TREE_DIMS: TreeDimensions = {
  treePosition: [0.55, 0, 2.25],
  treeHeight: 5.5,
  baseY: 0.58,
  maxRadius: 2.05,
};

const LUXURY_FINISHES: Array<{
  baseColor: string;
  accentColor: string;
  pattern: 0 | 1 | 2;
  roughness: number;
  metalness: number;
}> = [
  { baseColor: '#8d1522', accentColor: '#f3d182', pattern: 0, roughness: 0.12, metalness: 0.42 }, // Deep Crimson Glass
  { baseColor: '#d2aa54', accentColor: '#fff2cc', pattern: 1, roughness: 0.16, metalness: 0.86 }, // Champagne Gold
  { baseColor: '#154732', accentColor: '#ebd082', pattern: 2, roughness: 0.14, metalness: 0.46 }, // Forest Emerald
  { baseColor: '#e2dcd0', accentColor: '#c9a04e', pattern: 2, roughness: 0.2, metalness: 0.28 },  // Frosted Pearl
  { baseColor: '#1c3357', accentColor: '#dceaff', pattern: 0, roughness: 0.12, metalness: 0.52 }, // Midnight Sapphire
  { baseColor: '#8c5340', accentColor: '#f7ddb4', pattern: 1, roughness: 0.15, metalness: 0.72 }, // Smoked Bronze
];

/**
 * Computes exact natural outer-branch anchor coordinates for the 11 hidden-photo ornaments
 * distributed gracefully around the 360° tree canopy from eye-level to upper tiers.
 */
export function generatePhotoOrnaments(
  manifestPhotos?: Array<{ id: number; url: string; title: string }>
): PhotoOrnamentData[] {
  const { treeHeight, baseY, maxRadius } = TREE_DIMS;
  const count = 11;
  const items: PhotoOrnamentData[] = [];

  for (let i = 0; i < count; i++) {
    const f = 0.14 + (i / (count - 1)) * 0.62;
    const y = baseY + 0.35 + f * (treeHeight - baseY - 0.85);
    // Golden-angle-like azimuth spiral so ornaments wrap naturally around the whole tree
    const angle = i * 2.28 + 0.35;
    const profile = Math.pow(1 - f, 0.86);
    const r = maxRadius * profile * 1.14 + 0.24;

    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    const nx = Math.cos(angle);
    const nz = Math.sin(angle);

    const finish = LUXURY_FINISHES[i % LUXURY_FINISHES.length];
    const entry = manifestPhotos?.[i];
    const num = String(i + 1).padStart(2, '0');

    items.push({
      id: i + 1,
      photoUrl: entry?.url || `./photos/photo-${num}.jpg`,
      title: entry?.title || `მეგობრების მოგონება #${i + 1}`,
      position: [x, y, z],
      outwardNormal: [nx, 0.04, nz],
      radius: 0.145 + (i % 2) * 0.014,
      ...finish,
    });
  }

  return items;
}
