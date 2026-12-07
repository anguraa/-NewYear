import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { ArrowLeft, Download, Printer } from 'lucide-react';

interface PrintableQRPageProps {
  onBackToTree: () => void;
}

export const PrintableQRPage: React.FC<PrintableQRPageProps> = ({ onBackToTree }) => {
  const [url, setUrl] = useState(() => window.location.origin);
  const [title, setTitle] = useState('Scan to Step Inside Our Tree');
  const [subtitle, setSubtitle] = useState('დაასკანერე QR კოდი და შეაბიჯე ჩვენი ოთახის 3D ნაძვის ხეში');
  const [theme, setTheme] = useState<'forest' | 'ivory'>('forest');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    const target = url.trim() || window.location.origin;
    QRCode.toCanvas(canvasRef.current, target, {
      width: 560,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: {
        dark: theme === 'forest' ? '#0c2319' : '#1b1612',
        light: '#ffffff',
      },
    }).catch((err) => console.error('QR generation failed:', err));
  }, [url, theme]);

  const handleDownloadPNG = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = 'christmas-tree-3d-qr.png';
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
  };

  const isForest = theme === 'forest';

  return (
    <div className="min-h-screen bg-[#0d1412] px-4 py-6 text-[#f5efe4] print:bg-white print:p-0">
      {/* Editor Controls (Hidden Automatically When Printing) */}
      <div className="mx-auto mb-6 max-w-xl rounded-2xl border border-[#e6c57a]/25 bg-[#131e1b] p-5 shadow-xl print:hidden">
        <div className="mb-4 flex items-center justify-between">
          <button
            onClick={onBackToTree}
            className="flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-xs text-[#f5efe4]/85 transition hover:bg-white/10"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>3D ნაძვის ხე</span>
          </button>

          <div className="flex gap-2">
            <button
              onClick={() => setTheme('forest')}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                isForest ? 'bg-[#e6c57a] text-[#111c18]' : 'border border-white/15 text-white/75'
              }`}
            >
              Forest Green
            </button>
            <button
              onClick={() => setTheme('ivory')}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                !isForest ? 'bg-[#e6c57a] text-[#111c18]' : 'border border-white/15 text-white/75'
              }`}
            >
              Cream Ivory
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-[#e6c57a]">Live HTTPS URL (Vercel / Netlify)</label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://our-christmas-tree.vercel.app"
              className="w-full rounded-xl border border-[#e6c57a]/30 bg-[#0b1210] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#e6c57a]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#e6c57a]">Poster Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-[#0b1210] px-3.5 py-2 text-sm text-white outline-none focus:border-[#e6c57a]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#e6c57a]">Subtitle</label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-[#0b1210] px-3.5 py-2 text-sm text-white outline-none focus:border-[#e6c57a]"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            onClick={() => window.print()}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#e6c57a] to-[#c99b44] px-4 py-2.5 text-sm font-semibold text-[#151008] transition hover:opacity-95"
          >
            <Printer className="h-4 w-4" />
            <span>Print / Save as PDF</span>
          </button>
          <button
            onClick={handleDownloadPNG}
            className="flex items-center justify-center gap-2 rounded-xl border border-[#e6c57a]/35 px-4 py-2.5 text-sm font-medium text-[#e6c57a] transition hover:bg-[#e6c57a]/10"
          >
            <Download className="h-4 w-4" />
            <span>PNG</span>
          </button>
        </div>
      </div>

      {/* Print-Ready A5 / A4 Luxury Framed QR Card */}
      <div
        className={`qr-print-card mx-auto flex aspect-[210/297] w-full max-w-[540px] flex-col items-center justify-between rounded-3xl border-2 p-10 text-center shadow-2xl print:mx-auto print:h-[96vh] print:max-w-none print:rounded-none print:shadow-none ${
          isForest
            ? 'border-[#d8b464] bg-gradient-to-b from-[#10291f] via-[#0c1f18] to-[#081510] text-[#f5efe4]'
            : 'border-[#c49c48] bg-gradient-to-b from-[#faf6ee] to-[#f1e9da] text-[#1c1813]'
        }`}
      >
        <div className="space-y-3 pt-2">
          <div className="text-3xl text-[#d8b464]">✦</div>
          <h1 className="font-serif text-4xl font-semibold leading-tight tracking-wide">{title}</h1>
          <p className={`mx-auto max-w-xs text-sm leading-relaxed ${isForest ? 'text-[#e8dfd0]/80' : 'text-[#42392e]/85'}`}>
            {subtitle}
          </p>
        </div>

        <div className="rounded-3xl border-4 border-[#d8b464] bg-white p-4 shadow-2xl">
          <canvas ref={canvasRef} className="!h-[220px] !w-[220px] max-w-full" />
        </div>

        <div className="space-y-2 pb-2">
          <p className="text-xs uppercase tracking-[0.22em] text-[#c9a352]">
            Orbit • Pinch into Branches • Tap Ornaments
          </p>
          <p className={`break-all text-[11px] ${isForest ? 'text-white/45' : 'text-black/45'}`}>{url}</p>
        </div>
      </div>
    </div>
  );
};
