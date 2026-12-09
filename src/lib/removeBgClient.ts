/**
 * Client-side Automatic Background Remover (HTML5 Canvas edge-connected flood-fill):
 * - Detects the outer background color (white/near-white or uniform corner background)
 * - Flood-fills from all 4 borders so inner white text/logos on wrappers stay 100% intact!
 * - Soft-feathers 1px fringe pixels, trims transparent margins, and scales to max 512px
 *   so the transparent PNG saves cleanly in localStorage.
 */
export async function removeImageBackgroundToPng(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to decode image'));
    el.src = dataUrl;
  });

  // Scale down large phone photos first for instant processing & compact Firebase/localStorage sync
  const maxDim = 320;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return dataUrl;

  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  const d = imageData.data;

  // Sample average corner color to handle white, off-white, or uniform studio backdrops
  const corners = [
    0,
    (w - 1) * 4,
    (h - 1) * w * 4,
    ((h - 1) * w + (w - 1)) * 4,
  ];
  let refR = 0;
  let refG = 0;
  let refB = 0;
  for (const idx of corners) {
    refR += d[idx];
    refG += d[idx + 1];
    refB += d[idx + 2];
  }
  refR /= 4;
  refG /= 4;
  refB /= 4;

  const isBg = (i: number) => {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const a = d[i + 3];
    if (a < 20) return true;
    const minC = Math.min(r, g, b);
    const maxC = Math.max(r, g, b);
    // White / light gray studio background
    if (minC >= 216 && maxC - minC <= 32) return true;
    // Close to sampled uniform corner background
    const dist = Math.hypot(r - refR, g - refG, b - refB);
    return dist <= 38;
  };

  const visited = new Uint8Array(w * h);
  const bgMask = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const tryEnqueue = (x: number, y: number) => {
    const p = y * w + x;
    if (visited[p]) return;
    if (isBg(p * 4)) {
      visited[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    tryEnqueue(x, 0);
    tryEnqueue(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    tryEnqueue(0, y);
    tryEnqueue(w - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    bgMask[p] = 1;
    const x = p % w;
    const y = (p - x) / w;
    if (x + 1 < w) tryEnqueue(x + 1, y);
    if (x - 1 >= 0) tryEnqueue(x - 1, y);
    if (y + 1 < h) tryEnqueue(x, y + 1);
    if (y - 1 >= 0) tryEnqueue(x, y - 1);
  }

  // Apply transparency + soft edge anti-aliasing + compute tight crop box
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const i = p * 4;
      if (bgMask[p]) {
        d[i + 3] = 0;
      } else {
        // Check if touching background for smooth fringe feathering
        const touchesBg =
          (x + 1 < w && bgMask[p + 1]) ||
          (x - 1 >= 0 && bgMask[p - 1]) ||
          (y + 1 < h && bgMask[p + w]) ||
          (y - 1 >= 0 && bgMask[p - w]);
        if (touchesBg) {
          const dist = Math.hypot(d[i] - refR, d[i + 1] - refG, d[i + 2] - refB);
          if (dist < 68) {
            d[i + 3] = Math.round(d[i + 3] * Math.max(0.18, (dist - 25) / 50));
          }
        }
        if (d[i + 3] > 20) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);

  // Tightly crop transparent margins with 8px padding
  if (maxX > minX && maxY > minY) {
    const pad = 8;
    const cx = Math.max(0, minX - pad);
    const cy = Math.max(0, minY - pad);
    const cw = Math.min(w - cx, maxX - minX + 1 + pad * 2);
    const ch = Math.min(h - cy, maxY - minY + 1 + pad * 2);
    const out = document.createElement('canvas');
    out.width = cw;
    out.height = ch;
    const octx = out.getContext('2d');
    if (octx) {
      octx.drawImage(canvas, cx, cy, cw, ch, 0, 0, cw, ch);
      const webp = out.toDataURL('image/webp', 0.82);
      return webp.startsWith('data:image/webp') ? webp : out.toDataURL('image/png');
    }
  }

  const webp = canvas.toDataURL('image/webp', 0.82);
  return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png');
}
