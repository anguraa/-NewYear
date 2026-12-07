import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

const SOURCE_DIR = process.env.QR_PHOTOS_DIR || 'D:\\qr';
const TARGET_DIR = path.join(projectRoot, 'public', 'photos');
const ALLOWED_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

fs.mkdirSync(TARGET_DIR, { recursive: true });

let copied = [];

if (fs.existsSync(SOURCE_DIR)) {
  const files = fs
    .readdirSync(SOURCE_DIR)
    .filter((f) => ALLOWED_EXTS.has(path.extname(f).toLowerCase()))
    .sort((a, b) => a.localeCompare(b))
    .slice(0, 11);

  files.forEach((file, idx) => {
    const ext = path.extname(file).toLowerCase() === '.jpeg' ? '.jpg' : path.extname(file).toLowerCase();
    const num = String(idx + 1).padStart(2, '0');
    const targetName = `photo-${num}${ext}`;
    fs.copyFileSync(path.join(SOURCE_DIR, file), path.join(TARGET_DIR, targetName));
    copied.push({
      id: idx + 1,
      filename: targetName,
      url: `/photos/${targetName}`,
      originalName: file,
      title: `Memory #${idx + 1}`,
    });
  });

  console.log(`[sync-photos] Synced ${copied.length} photos from ${SOURCE_DIR} -> ${TARGET_DIR}`);
} else {
  console.warn(`[sync-photos] Source directory ${SOURCE_DIR} not found; checking existing public/photos/`);
  const existing = fs
    .readdirSync(TARGET_DIR)
    .filter((f) => ALLOWED_EXTS.has(path.extname(f).toLowerCase()))
    .sort()
    .slice(0, 11);

  if (existing.length > 0) {
    copied = existing.map((file, idx) => ({
      id: idx + 1,
      filename: file,
      url: `/photos/${file}`,
      originalName: file,
      title: `Memory #${idx + 1}`,
    }));
  } else {
    // Graceful cloud fallback manifest
    for (let i = 1; i <= 11; i++) {
      copied.push({
        id: i,
        filename: `placeholder-${i}`,
        url: '',
        originalName: `placeholder-${i}`,
        title: `Memory #${i}`,
      });
    }
  }
}

const manifestPath = path.join(TARGET_DIR, 'manifest.json');
fs.writeFileSync(manifestPath, JSON.stringify({ count: copied.length, photos: copied }, null, 2));
console.log(`[sync-photos] Wrote manifest to ${manifestPath}`);
