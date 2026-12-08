import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { ArrowLeft, Download, Gift, Printer, Sparkles, Smartphone } from 'lucide-react';
import { EXACT_COPY, TARGET_QR_URL } from '../../data/holidayData';

interface PrintableQRPageProps {
  onBackToTree: () => void;
}

type QrShape = 'dots' | 'diamonds';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/**
 * Renders an artistic, high-contrast holiday QR code with:
 * - Rounded crystal dots or festive diamond modules in a rich pine-emerald gradient
 * - Sculpted rounded finder eyes with crimson/gold jewel centers
 * - 100% phone-scannable (Error Correction Level H + proper quiet zone)
 */
function renderArtisticHolidayQR(
  canvas: HTMLCanvasElement,
  text: string,
  shape: QrShape,
  isForest: boolean
) {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'H' });
  const count = qr.modules.size;
  const data = qr.modules.data;

  const size = 900;
  const quiet = 3; // generous white quiet zone for instant scanning
  const cell = size / (count + quiet * 2);
  const offset = quiet * cell;

  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Pure white quiet-zone background for reliable camera contrast
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  // Rich holiday gradient for data modules
  const grad = ctx.createLinearGradient(0, 0, size, size);
  if (isForest) {
    grad.addColorStop(0, '#0b3b28');
    grad.addColorStop(0.5, '#072419');
    grad.addColorStop(1, '#12422e');
  } else {
    grad.addColorStop(0, '#1f1710');
    grad.addColorStop(0.5, '#0e2b1d');
    grad.addColorStop(1, '#4a151b');
  }

  const isFinderZone = (r: number, c: number) =>
    (r < 7 && c < 7) ||
    (r < 7 && c >= count - 7) ||
    (r >= count - 7 && c < 7);

  // Center safe cutout for 🎁 emblem (kept small within H-level 30% tolerance)
  const centerIdx = (count - 1) / 2;
  const centerCutRadius = count * 0.135;

  // Draw artistic data modules
  ctx.fillStyle = grad;
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (isFinderZone(r, c)) continue;
      if (!data[r * count + c]) continue;
      if (Math.hypot(r - centerIdx, c - centerIdx) < centerCutRadius) continue;

      const x = offset + c * cell;
      const y = offset + r * cell;
      const cx = x + cell / 2;
      const cy = y + cell / 2;

      if (shape === 'diamonds') {
        const rad = cell * 0.48;
        ctx.beginPath();
        ctx.moveTo(cx, cy - rad);
        ctx.lineTo(cx + rad, cy);
        ctx.lineTo(cx, cy + rad);
        ctx.lineTo(cx - rad, cy);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(cx, cy, cell * 0.43, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Draw 3 ornate rounded Finder Eyes (outer emerald ring + crimson/gold jewel core!)
  const finders: Array<[number, number]> = [
    [0, 0],
    [0, count - 7],
    [count - 7, 0],
  ];

  for (const [fr, fc] of finders) {
    const fx = offset + fc * cell;
    const fy = offset + fr * cell;
    const outerS = 7 * cell;
    const midS = 5 * cell;
    const innerS = 3 * cell;

    // Outer rounded frame
    ctx.fillStyle = '#092d1e';
    drawRoundedRect(ctx, fx, fy, outerS, outerS, cell * 1.9);
    ctx.fill();

    // Crisp white inner ring
    ctx.fillStyle = '#ffffff';
    drawRoundedRect(ctx, fx + cell, fy + cell, midS, midS, cell * 1.25);
    ctx.fill();

    // Festive crimson-gold inner jewel
    const eyeGrad = ctx.createLinearGradient(fx, fy, fx + outerS, fy + outerS);
    eyeGrad.addColorStop(0, '#9e1b29');
    eyeGrad.addColorStop(1, '#c9932c');
    ctx.fillStyle = eyeGrad;
    drawRoundedRect(ctx, fx + cell * 2, fy + cell * 2, innerS, innerS, cell * 0.9);
    ctx.fill();
  }
}

export const PrintableQRPage: React.FC<PrintableQRPageProps> = ({ onBackToTree }) => {
  const [url, setUrl] = useState(TARGET_QR_URL);
  const [headline, setHeadline] = useState(EXACT_COPY.posterText);
  const [footerText, setFooterText] = useState('შენი საჩუქარი ნაძვის ხის ქვეშ გელოდება 🎁');
  const [theme, setTheme] = useState<'forest' | 'ivory'>('forest');
  const [qrShape, setQrShape] = useState<QrShape>('dots');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const isForest = theme === 'forest';

  useEffect(() => {
    if (!canvasRef.current) return;
    try {
      renderArtisticHolidayQR(
        canvasRef.current,
        url.trim() || TARGET_QR_URL,
        qrShape,
        isForest
      );
    } catch (err) {
      console.error('QR generation failed:', err);
    }
  }, [url, qrShape, isForest]);

  const handleDownloadPNG = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = 'christmas-tree-3d-qr.png';
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="min-h-screen bg-[#0a120f] px-3 py-5 text-[#f5efe4] print:min-h-0 print:bg-white print:p-0">
      <style>{`@page { size: A4 portrait; margin: 0; }`}</style>

      {/* Editor Controls (Hidden When Printing) */}
      <div className="no-print mx-auto mb-5 max-w-xl rounded-2xl border border-[#e6c57a]/25 bg-[#131e1b] p-4 sm:p-5 shadow-xl print:hidden">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <button
            onClick={onBackToTree}
            className="flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-xs text-[#f5efe4]/85 transition hover:bg-white/10 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>3D ნაძვის ხე</span>
          </button>

          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setQrShape('dots')}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                qrShape === 'dots' ? 'bg-emerald-400 text-[#0c1c14]' : 'border border-white/15 text-white/75'
              }`}
            >
              ● კრისტალები
            </button>
            <button
              onClick={() => setQrShape('diamonds')}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                qrShape === 'diamonds' ? 'bg-emerald-400 text-[#0c1c14]' : 'border border-white/15 text-white/75'
              }`}
            >
              ✦ რომბები
            </button>
            <button
              onClick={() => setTheme('forest')}
              className={`rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer ${
                isForest ? 'bg-[#e6c57a] text-[#111c18]' : 'border border-white/15 text-white/75'
              }`}
            >
              ნაძვისხე
            </button>
            <button
              onClick={() => setTheme('ivory')}
              className={`rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer ${
                !isForest ? 'bg-[#e6c57a] text-[#111c18]' : 'border border-white/15 text-white/75'
              }`}
            >
              სპილოსძვლისფერი
            </button>
          </div>
        </div>

        {/* Live Editable A4 Poster Text & URL */}
        <div className="space-y-2.5">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#e6c57a]">
              A4 პოსტერის მთავარი ტექსტი (ზედა წარწერა)
            </label>
            <textarea
              rows={2}
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="w-full rounded-xl border border-[#e6c57a]/30 bg-[#0b1210] px-3 py-2 text-xs sm:text-sm text-white outline-none focus:border-[#e6c57a] resize-none"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#e6c57a]">
                ქვედა წარწერა
              </label>
              <input
                type="text"
                value={footerText}
                onChange={(e) => setFooterText(e.target.value)}
                className="w-full rounded-xl border border-[#e6c57a]/30 bg-[#0b1210] px-3 py-2 text-xs text-white outline-none focus:border-[#e6c57a]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#e6c57a]">
                საიტის ბმული (QR URL)
              </label>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="w-full rounded-xl border border-[#e6c57a]/30 bg-[#0b1210] px-3 py-2 text-xs text-white outline-none focus:border-[#e6c57a]"
              />
            </div>
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap gap-2.5">
          <button
            onClick={() => window.print()}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#f0d18c] via-[#ffe29a] to-[#c99b44] px-4 py-2.5 text-sm font-extrabold text-[#151008] transition hover:opacity-95 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>დაბეჭდვა / PDF (ზუსტი A4)</span>
          </button>
          <button
            onClick={handleDownloadPNG}
            className="flex items-center justify-center gap-2 rounded-xl border border-[#e6c57a]/35 px-4 py-2.5 text-sm font-medium text-[#e6c57a] transition hover:bg-[#e6c57a]/10 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>QR PNG</span>
          </button>
        </div>
      </div>

      {/* STRICT SINGLE-PAGE A4 POSTER (210mm x 297mm) WITH ARTISTIC ORNAMENT-FRAMED QR */}
      <div
        className={`relative mx-auto flex aspect-[210/297] w-full max-w-[595px] flex-col items-center justify-between overflow-hidden rounded-[1.8rem] border-[5px] px-7 py-7 sm:px-9 sm:py-8 text-center shadow-[0_32px_96px_rgba(0,0,0,0.85)] print:mx-0 print:h-[297mm] print:w-[210mm] print:max-w-none print:rounded-none print:px-[16mm] print:py-[14mm] print:shadow-none ${
          isForest
            ? 'border-[#d8b464] bg-[radial-gradient(ellipse_at_top,#173d2c_0%,#0c2118_55%,#06110c_100%)] text-[#fbf5e9]'
            : 'border-[#c49c48] bg-[radial-gradient(ellipse_at_top,#fffdf8_0%,#f6eedf_65%,#ece0ca_100%)] text-[#1b1611]'
        }`}
      >
        {/* Inner Ornate Filigree Double Border */}
        <div
          className={`pointer-events-none absolute inset-3 rounded-[1.35rem] border ${
            isForest ? 'border-[#e6c57a]/35' : 'border-[#b88c38]/40'
          }`}
        />

        {/* Golden Corner Ornaments */}
        {['top-4 left-5', 'top-4 right-5', 'bottom-4 left-5', 'bottom-4 right-5'].map(
          (pos, idx) => (
            <div
              key={idx}
              className={`pointer-events-none absolute ${pos} text-base text-[#d8b464]/80`}
            >
              ✦
            </div>
          )
        )}

        {/* Subtle Festive Christmas Tree Silhouette Backdrop */}
        <svg
          viewBox="0 0 420 580"
          className={`pointer-events-none absolute inset-0 h-full w-full ${
            isForest ? 'opacity-[0.19]' : 'opacity-[0.12]'
          }`}
          preserveAspectRatio="xMidYMid meet"
        >
          <polygon
            points="210,16 216,33 234,33 219,44 225,61 210,50 195,61 201,44 186,33 204,33"
            fill="#f5d061"
          />
          <polygon points="210,56 138,168 282,168" fill="#10b981" />
          <polygon points="210,126 102,272 318,272" fill="#059669" />
          <polygon points="210,206 66,392 354,392" fill="#047857" />
          <polygon points="210,304 38,492 382,492" fill="#065f46" />
          <rect x="184" y="492" width="52" height="46" rx="8" fill="#78350f" />
          <circle cx="176" cy="145" r="7" fill="#ef4444" />
          <circle cx="244" cy="155" r="6" fill="#fbbf24" />
          <circle cx="145" cy="248" r="8" fill="#fbbf24" />
          <circle cx="272" cy="245" r="7" fill="#ef4444" />
          <circle cx="110" cy="360" r="9" fill="#ef4444" />
          <circle cx="308" cy="364" r="8" fill="#fbbf24" />
        </svg>

        {/* Top Festive Header (Editable Live!) */}
        <div className="relative z-10 flex flex-col items-center space-y-2.5">
          <div
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-[11px] font-extrabold tracking-wider uppercase ${
              isForest
                ? 'border-[#f0d18c]/45 bg-[#f0d18c]/15 text-[#ffe39c]'
                : 'border-[#b88c38]/40 bg-[#d8b464]/20 text-[#6e4e12]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>🎄 საახალწლო გათამაშება • 3D ნაძვის ხე ✨</span>
          </div>

          <h1 className="font-serif-ka max-w-[96%] text-xl sm:text-2xl print:text-[23pt] font-extrabold leading-snug tracking-wide">
            {headline}
          </h1>
        </div>

        {/* Center Artistic Christmas Bauble-Capped QR Code (Fits Perfectly Inside A4!) */}
        <div className="relative z-10 flex flex-col items-center">
          {/* Golden Christmas Ornament Cap & Hanging Loop */}
          <div className="flex flex-col items-center -mb-2 z-20">
            <div className="h-4 w-4 rounded-full border-[3px] border-[#f0d18c]" />
            <div className="h-4 w-16 rounded-t-lg bg-gradient-to-r from-[#b88628] via-[#ffe6a0] to-[#b88628] border border-[#f5d888] shadow-md flex items-center justify-center">
              <Gift className="h-3 w-3 text-[#18100d]" />
            </div>
          </div>

          {/* Ornate Golden Jewel Frame Around Artistic QR */}
          <div className="relative rounded-[2.2rem] bg-gradient-to-br from-[#ffeaad] via-[#d9a845] to-[#9b6c1b] p-[6px] shadow-[0_20px_60px_rgba(240,209,140,0.42)]">
            <span className="pointer-events-none absolute -top-2 -left-2 h-6 w-6 rounded-tl-2xl border-t-4 border-l-4 border-[#ffe8a3]" />
            <span className="pointer-events-none absolute -top-2 -right-2 h-6 w-6 rounded-tr-2xl border-t-4 border-r-4 border-[#ffe8a3]" />
            <span className="pointer-events-none absolute -bottom-2 -left-2 h-6 w-6 rounded-bl-2xl border-b-4 border-l-4 border-[#ffe8a3]" />
            <span className="pointer-events-none absolute -bottom-2 -right-2 h-6 w-6 rounded-br-2xl border-b-4 border-r-4 border-[#ffe8a3]" />

            <div className="relative rounded-[1.85rem] bg-white p-2.5 sm:p-3">
              <canvas
                ref={canvasRef}
                className="block h-[265px] w-[265px] sm:h-[310px] sm:w-[310px] print:h-[116mm] print:w-[116mm]"
              />
              {/* Center Decorative Gift Emblem Over H-Level QR */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl border-[3px] border-[#d4a548] bg-gradient-to-br from-[#143627] to-[#0a1d14] text-2xl shadow-[0_6px_18px_rgba(0,0,0,0.45)]">
                  🎁
                </div>
              </div>
            </div>
          </div>

          {/* 3-Step Micro-Instructions */}
          <div
            className={`mt-3.5 grid grid-cols-3 gap-2 rounded-2xl border px-3.5 py-2 text-[11px] font-extrabold ${
              isForest
                ? 'border-[#f0d18c]/30 bg-black/35 text-[#fff4dd]'
                : 'border-[#c49c48]/35 bg-white/75 text-[#2b2219]'
            }`}
          >
            <div>📷 1. დაასკანერე</div>
            <div>🎁 2. გახსენი ყუთი</div>
            <div>🎉 3. მოიგე პრიზი!</div>
          </div>
        </div>

        {/* Bottom Callout & Link */}
        <div className="relative z-10 flex flex-col items-center space-y-1.5">
          <div
            className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs sm:text-sm font-extrabold ${
              isForest
                ? 'bg-[#f0d18c]/18 text-[#ffe39c] border border-[#f0d18c]/35'
                : 'bg-[#173d2c] text-[#ffe39c]'
            }`}
          >
            <Smartphone className="h-4 w-4" />
            <span>{footerText}</span>
          </div>
          <p className={`break-all text-[10px] ${isForest ? 'text-white/45' : 'text-black/45'}`}>
            {url}
          </p>
        </div>
      </div>
    </div>
  );
};
