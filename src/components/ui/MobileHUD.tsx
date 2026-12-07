import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, QrCode, RotateCcw, Sparkles, TreePine, Volume2, VolumeX } from 'lucide-react';
import { PhotoOrnamentData } from '../../data/ornamentConfig';

interface MobileHUDProps {
  ready: boolean;
  discoveredCount: number;
  totalCount: number;
  selectedOrnament: PhotoOrnamentData | null;
  onBackFromOrnament: () => void;
  onResetView: () => void;
  onFindNext: () => void;
  onShakeTree: () => void;
  onOpenQR: () => void;
}

/**
 * Lightweight Web Audio festive celesta + cozy fireplace crackle ambience toggle.
 */
function useFestiveAmbience() {
  const [playing, setPlaying] = useState(false);
  const ctxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const stepRef = useRef(0);

  const toggle = () => {
    if (!ctxRef.current) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctxRef.current = new AudioCtx();
    }
    const ctx = ctxRef.current;
    if (ctx.state === 'suspended') ctx.resume();

    if (playing) {
      if (timerRef.current) window.clearInterval(timerRef.current);
      timerRef.current = null;
      setPlaying(false);
      return;
    }

    const notes = [76, 76, 76, 0, 76, 76, 76, 0, 76, 79, 72, 74, 76, 0, 0, 0, 77, 77, 77, 77, 77, 76, 76, 76, 79, 79, 77, 74, 72, 0, 0, 0];
    setPlaying(true);
    timerRef.current = window.setInterval(() => {
      const midi = notes[stepRef.current % notes.length];
      stepRef.current++;
      if (!midi || !ctxRef.current) return;
      const now = ctxRef.current.currentTime;
      const osc = ctxRef.current.createOscillator();
      const gain = ctxRef.current.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440 * Math.pow(2, (midi - 69) / 12), now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.055, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
      osc.connect(gain);
      gain.connect(ctxRef.current.destination);
      osc.start(now);
      osc.stop(now + 1.3);
    }, 360);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      ctxRef.current?.close();
    };
  }, []);

  return { playing, toggle };
}

export const MobileHUD: React.FC<MobileHUDProps> = ({
  ready,
  discoveredCount,
  totalCount,
  selectedOrnament,
  onBackFromOrnament,
  onResetView,
  onFindNext,
  onShakeTree,
  onOpenQR,
}) => {
  const [showHint, setShowHint] = useState(true);
  const [progress, setProgress] = useState(24);
  const { playing, toggle } = useFestiveAmbience();

  useEffect(() => {
    const id = window.setInterval(() => {
      setProgress((p) => (ready ? 100 : Math.min(92, p + 12)));
    }, 120);
    return () => window.clearInterval(id);
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => setShowHint(false), 4200);
    return () => window.clearTimeout(t);
  }, [ready]);

  return (
    <>
      {/* Subtle Initial Loading Screen with Progress Bar */}
      <div
        className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#140d0a] transition-opacity duration-700 ${
          ready ? 'pointer-events-none opacity-0' : 'opacity-100'
        }`}
      >
        <p className="font-serif text-2xl tracking-wide text-[#f0d18c]">ჩვენი 3D ნაძვის ხე</p>
        <p className="mt-1 text-xs text-[#e6d6bc]/70">ინთება ბუხარი და ნაძვის ხის განათებები...</p>
        <div className="mt-5 h-1 w-44 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#d4a34a] to-[#ffe4a0] transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Discreet Top Bar */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between px-3.5 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-[#f0d18c]/20 bg-[#180f0c]/60 px-3.5 py-1.5 backdrop-blur-md">
          <span className="text-xs font-medium text-[#f5ead4]">მოგონებები</span>
          <span className="text-xs font-semibold text-[#f0d18c]">
            {discoveredCount} / {totalCount}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={toggle}
            aria-label="Toggle festive ambience"
            className={`flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-md transition ${
              playing
                ? 'border-[#f0d18c]/60 bg-[#f0d18c]/20 text-[#f5d896]'
                : 'border-[#f0d18c]/20 bg-[#180f0c]/60 text-[#f5ead4]/85 hover:bg-[#180f0c]/80'
            }`}
          >
            {playing ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          <button
            onClick={onShakeTree}
            aria-label="Shake Christmas tree"
            title="შეარყიე ნაძვის ხე"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#f0d18c]/20 bg-[#180f0c]/60 text-[#9ce0ad] backdrop-blur-md transition hover:bg-[#180f0c]/80 active:scale-90"
          >
            <TreePine className="h-4 w-4" />
          </button>

          <button
            onClick={onFindNext}
            aria-label="Discover next ornament"
            title="იპოვე სათამაშო"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#f0d18c]/20 bg-[#180f0c]/60 text-[#f0d18c] backdrop-blur-md transition hover:bg-[#180f0c]/80"
          >
            <Sparkles className="h-4 w-4" />
          </button>

          <button
            onClick={onResetView}
            aria-label="Reset camera view"
            title="სრული ხედი"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#f0d18c]/20 bg-[#180f0c]/60 text-[#f5ead4]/85 backdrop-blur-md transition hover:bg-[#180f0c]/80"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            onClick={onOpenQR}
            aria-label="Open printable QR poster"
            title="დასაბეჭდი QR კოდი"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#f0d18c]/20 bg-[#180f0c]/60 text-[#f5ead4]/85 backdrop-blur-md transition hover:bg-[#180f0c]/80"
          >
            <QrCode className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Subtle First-Load Ambient Hint (fades out after 4s) */}
      {!selectedOrnament && (
        <div
          className={`pointer-events-none fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#f0d18c]/25 bg-[#180f0c]/70 px-4 py-2 text-xs text-[#f5ead4] backdrop-blur-md transition-all duration-700 ${
            showHint && ready ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
          }`}
        >
          შეეხე ნებისმიერ სათამაშოს მეგობრის ფოტოს სანახავად
        </div>
      )}

      {/* Minimal Floating "Back" Pill When Inspecting a Revealed Crystal Ornament */}
      {selectedOrnament && (
        <div className="fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-full border border-[#f0d18c]/35 bg-[#180f0c]/80 px-4 py-2 shadow-2xl backdrop-blur-md">
          <button
            onClick={onBackFromOrnament}
            className="flex items-center gap-1.5 rounded-full bg-[#f0d18c]/15 px-3 py-1 text-xs font-medium text-[#f5d896] transition hover:bg-[#f0d18c]/25"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>უკან</span>
          </button>
          <span className="text-xs font-medium text-[#f7f0e2]">{selectedOrnament.title}</span>
          <button
            onClick={onFindNext}
            className="rounded-full border border-[#f0d18c]/25 px-2.5 py-1 text-[11px] text-[#f0d18c] transition hover:bg-[#f0d18c]/15"
          >
            შემდეგი →
          </button>
        </div>
      )}
    </>
  );
};
