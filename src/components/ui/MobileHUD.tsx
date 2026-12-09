import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Gift,
  Palette,
  QrCode,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrainFront,
  TreePine,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PhotoOrnamentData } from '../../data/ornamentConfig';
import { audioEngine } from '../../lib/audioEngine';
import { LightingTheme } from '../scene/PhotorealTree';

interface MobileHUDProps {
  ready: boolean;
  selectedOrnament: PhotoOrnamentData | null;
  adminTestMode: boolean;
  hasOpenedGift: boolean;
  lightingTheme: LightingTheme;
  secretCount: number;
  fireworksToast: boolean;
  retryApprovedBanner: boolean;
  pendingRetryCount: number;
  initialVisitorName?: string;
  onSaveVisitorName: (name: string) => void;
  onCycleTheme: () => void;
  onBackFromOrnament: () => void;
  onResetView: () => void;
  onFindNext: () => void;
  onShakeTree: () => void;
  onSpinTree: () => void;
  onOpenQR: () => void;
  onOpenAdmin: () => void;
}

function getNewYearCountdown() {
  const now = new Date();
  const nextYear = now.getFullYear() + 1;
  const target = new Date(nextYear, 0, 1, 0, 0, 0).getTime();
  const diff = Math.max(0, target - now.getTime());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  const secs = Math.floor((diff / 1000) % 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    nextYear,
    text: `${days}დ ${pad(hours)}:${pad(mins)}:${pad(secs)}`,
  };
}

export const MobileHUD: React.FC<MobileHUDProps> = ({
  ready,
  selectedOrnament,
  adminTestMode,
  hasOpenedGift,
  lightingTheme,
  secretCount,
  fireworksToast,
  retryApprovedBanner,
  pendingRetryCount,
  initialVisitorName = '',
  onSaveVisitorName,
  onCycleTheme,
  onBackFromOrnament,
  onResetView,
  onFindNext,
  onShakeTree,
  onSpinTree,
  onOpenQR,
  onOpenAdmin,
}) => {
  const [progress, setProgress] = useState(24);
  const [visitorNameInput] = useState(initialVisitorName);
  const [countdown, setCountdown] = useState(() => getNewYearCountdown());
  const [musicOn, setMusicOn] = useState(audioEngine.musicEnabled);
  const [trainOn, setTrainOn] = useState(audioEngine.trainEnabled);
  const [musicVol, setMusicVol] = useState(Math.round(audioEngine.musicVolume * 100));
  const [trainVol, setTrainVol] = useState(Math.round(audioEngine.trainVolume * 100));
  const [showAudioMixer, setShowAudioMixer] = useState(false);
  const [showWelcomeIntro, setShowWelcomeIntro] = useState(() => {
    try {
      return sessionStorage.getItem('qr_holiday_welcome_seen') !== '1';
    } catch {
      return true;
    }
  });

  const dismissWelcome = () => {
    if (visitorNameInput.trim()) {
      onSaveVisitorName(visitorNameInput.trim());
    }
    setShowWelcomeIntro(false);
    audioEngine.tryAutoStartAmbience();
    try {
      sessionStorage.setItem('qr_holiday_welcome_seen', '1');
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const unsub = audioEngine.subscribe(() => {
      setMusicOn(audioEngine.musicEnabled);
      setTrainOn(audioEngine.trainEnabled);
    });
    const onFirstGesture = () => {
      audioEngine.tryAutoStartAmbience();
      window.removeEventListener('pointerdown', onFirstGesture);
    };
    window.addEventListener('pointerdown', onFirstGesture, { passive: true });
    return () => {
      unsub();
      window.removeEventListener('pointerdown', onFirstGesture);
    };
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      setProgress((p) => (ready ? 100 : Math.min(92, p + 12)));
    }, 120);
    return () => window.clearInterval(id);
  }, [ready]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(getNewYearCountdown());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const themeBadge =
    lightingTheme === 'frost'
      ? { label: '❄️ ზამთრის ბროლი', cls: 'border-sky-300/65 bg-sky-400/25 text-sky-200' }
      : lightingTheme === 'party'
      ? { label: '🎉 წვეულების შუქები', cls: 'border-fuchsia-300/65 bg-fuchsia-500/25 text-fuchsia-200' }
      : { label: '🔥 თბილი ბუხარი', cls: 'border-[#f0d18c]/40 bg-[#f0d18c]/15 text-[#ffe39c]' };

  return (
    <>
      {/* Subtle Initial Loading Screen */}
      <div
        className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#140d0a] transition-opacity duration-700 ${
          ready ? 'pointer-events-none opacity-0' : 'opacity-100'
        }`}
      >
        <p className="font-serif-ka text-2xl tracking-wide text-[#f0d18c]">
          ჩვენი 3D ნაძვის ხე
        </p>
        <p className="mt-1 text-xs text-[#e6d6bc]/70">
          ინთება ბუხარი, ნაძვის ხის განათებები და საჩუქრები...
        </p>
        <div className="mt-5 h-1 w-44 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#d4a34a] to-[#ffe4a0] transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Marketing-Polished Welcome Intro Card on Entry (Rich Deep Emerald Dialog Style) */}
      {ready && showWelcomeIntro && !hasOpenedGift && (
        <div
          onClick={dismissWelcome}
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#060c09]/55 backdrop-blur-[3px] px-4 py-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background:
                'linear-gradient(180deg, rgba(16, 13, 11, 0.28) 0%, rgba(12, 10, 9, 0.36) 100%)',
            }}
            className="relative w-full max-w-sm rounded-[1.85rem] backdrop-blur-md border border-[#f0d18c]/45 p-6 text-center shadow-[0_28px_80px_rgba(0,0,0,0.58),inset_0_1px_0_rgba(255,248,230,0.28)] space-y-4 [&_h2]:text-[#fffdf7] [&_h2]:[text-shadow:0_2px_14px_rgba(0,0,0,0.95),0_1px_3px_rgba(0,0,0,0.95)] [&_p]:text-[#fffaf0] [&_p]:font-medium [&_p]:[text-shadow:0_2px_10px_rgba(0,0,0,0.95),0_1px_2px_rgba(0,0,0,0.9)]"
          >
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#f0d18c]/35 bg-[#f0d18c]/12 px-3.5 py-1 text-[11px] font-extrabold text-[#ffe39c] tracking-wide">
              <Sparkles className="h-3.5 w-3.5" />
              <span>საახალწლო სიურპრიზი გელოდება</span>
            </div>

            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#f0d18c]/30 bg-gradient-to-br from-[#f0d18c]/20 to-[#c99b44]/10 text-4xl shadow-[0_0_32px_rgba(240,209,140,0.28)]">
              🎁
            </div>

            <h2 className="font-serif-ka text-xl sm:text-2xl font-extrabold leading-snug text-[#fbf4e6]">
              გახსენი საჩუქარი ნაძვის ხის ქვეშ და მოიგე პრიზი!
            </h2>

            <p className="text-xs sm:text-sm leading-relaxed text-[#e6d9c3]/85">
              აირჩიე სასურველი საჩუქრის ყუთი ჩვენი 3D ნაძვის ხის ძირას, გამოსცადე საახალწლო იღბალი და მოიგე რეალური პრიზი ადგილზევე ✨
            </p>

            <div className="rounded-2xl border border-amber-300/45 bg-black/40 backdrop-blur-sm px-3.5 py-2.5 text-[11px] sm:text-xs font-semibold leading-relaxed text-[#ffebb3] [text-shadow:0_1px_4px_rgba(0,0,0,0.9)]">
              ⚠️ გაითვალისწინეთ: ერთი დასკანერებით მხოლოდ ერთი საჩუქრის ყუთის არჩევისა და გახსნის შესაძლებლობა გაქვთ — აირჩიეთ ყურადღებით!
            </div>

            <button
              type="button"
              onClick={dismissWelcome}
              className="w-full rounded-full bg-gradient-to-r from-[#f0d18c] via-[#ffe6a3] to-[#c99b44] py-3.5 text-sm font-extrabold text-[#18100d] shadow-[0_12px_34px_rgba(240,209,140,0.45)] transition hover:brightness-105 active:scale-95 cursor-pointer"
            >
              🎁 საჩუქრის არჩევა
            </button>
          </div>
        </div>
      )}

      {/* Top Bar — 2-Row Centered Stack on Mobile (Zero Clipping on 360px/375px/390px!), Classic Single Row on Desktop */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-col sm:flex-row items-center sm:items-start sm:justify-between gap-2 px-3 sm:px-4 pt-[max(0.6rem,env(safe-area-inset-top))]">
        {/* Clear QR Entry Gift Prompt */}
        <div className="pointer-events-auto flex items-center justify-center sm:justify-start gap-2 rounded-full border border-[#f0d18c]/35 bg-[#180f0c]/78 px-3.5 py-1.5 sm:py-2 backdrop-blur-xl shadow-lg w-full max-w-[350px] sm:w-auto sm:max-w-none">
          <Gift className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#f0d18c] shrink-0 animate-bounce" />
          <span className="text-[11px] sm:text-xs font-semibold text-[#f7f0e2] text-center sm:text-left leading-tight">
            {adminTestMode
              ? 'ადმინ ტესტ-რეჟიმი • გახსენი ნებისმიერი საჩუქარი!'
              : hasOpenedGift
              ? 'დაათვალიერე ნაძვის ხე, სათამაშოები და მატარებელი ✨'
              : 'გახსენი ნებისმიერი საჩუქარი და მოიგე პრიზი!'}
          </span>
        </div>

        {/* Action Icons — Compact Centered Pill on Mobile so EVERY Icon Fits 100% Inside Screen */}
        <div className="pointer-events-auto flex items-center justify-center gap-1.5 sm:gap-2 rounded-full border border-[#f0d18c]/20 sm:border-transparent bg-[#180f0c]/65 sm:bg-transparent px-2 py-1 sm:p-0 backdrop-blur-xl sm:backdrop-blur-none shrink-0 max-w-full">
          {/* Holiday Music Toggle */}
          <button
            onClick={() => setMusicOn(audioEngine.toggleMusic())}
            aria-label="საახალწლო მუსიკა"
            title="საახალწლო მუსიკა"
            className={`flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-xl transition cursor-pointer ${
              musicOn
                ? 'border-[#f0d18c]/60 bg-[#f0d18c]/25 text-[#f5d896]'
                : 'border-[#f0d18c]/20 bg-[#180f0c]/60 text-[#f5ead4]/85 hover:bg-[#180f0c]/85'
            }`}
          >
            {musicOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          {/* Moving Train Sound Toggle */}
          <button
            onClick={() => setTrainOn(audioEngine.toggleTrain())}
            aria-label="მატარებლის ხმა"
            title="მატარებლის ხმა"
            className={`flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-xl transition cursor-pointer ${
              trainOn
                ? 'border-emerald-300/60 bg-emerald-400/25 text-emerald-200'
                : 'border-[#f0d18c]/20 bg-[#180f0c]/60 text-[#f5ead4]/85 hover:bg-[#180f0c]/85'
            }`}
          >
            <TrainFront className="h-4 w-4" />
          </button>

          {/* Audio Volume Mixer Popover Toggle */}
          <button
            onClick={() => setShowAudioMixer((v) => !v)}
            aria-label="ხმის რეგულაცია"
            title="მუსიკის და მატარებლის ხმის რეგულაცია"
            className={`flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-xl transition cursor-pointer ${
              showAudioMixer
                ? 'border-[#f0d18c]/70 bg-[#f0d18c]/25 text-[#f5d896]'
                : 'border-[#f0d18c]/20 bg-[#180f0c]/60 text-[#f5ead4]/85 hover:bg-[#180f0c]/85'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>

          {/* 1-Tap Lighting Theme Switcher */}
          <button
            onClick={onCycleTheme}
            aria-label={`განათების თემა: ${themeBadge.label}`}
            title={`განათების თემა: ${themeBadge.label}`}
            className={`flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-xl transition active:scale-90 cursor-pointer ${themeBadge.cls}`}
          >
            <Palette className="h-4 w-4" />
          </button>

          {/* 360° Tree Spin */}
          <button
            onClick={onSpinTree}
            aria-label="დააბზრიალე ნაძვის ხე 360°"
            title="დააბზრიალე ნაძვის ხე 360°"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#f0d18c]/25 bg-[#180f0c]/60 text-[#f0d18c] backdrop-blur-xl transition hover:bg-[#180f0c]/85 active:scale-90 cursor-pointer"
          >
            <RotateCw className="h-4 w-4" />
          </button>

          {/* Shake Tree */}
          <button
            onClick={onShakeTree}
            aria-label="შეარყიე ნაძვის ხე"
            title="შეარყიე ნაძვის ხე"
            className="hidden sm:flex h-9 w-9 items-center justify-center rounded-full border border-[#f0d18c]/20 bg-[#180f0c]/60 text-[#9ce0ad] backdrop-blur-xl transition hover:bg-[#180f0c]/85 active:scale-90 cursor-pointer"
          >
            <TreePine className="h-4 w-4" />
          </button>

          {/* Discover Next Ornament */}
          <button
            onClick={onFindNext}
            aria-label="იპოვე სათამაშო"
            title="იპოვე სათამაშო"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#f0d18c]/20 bg-[#180f0c]/60 text-[#f0d18c] backdrop-blur-xl transition hover:bg-[#180f0c]/85 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
          </button>

          {/* Reset Camera View */}
          <button
            onClick={onResetView}
            aria-label="სრული ხედი"
            title="სრული ხედი"
            className="hidden sm:flex h-9 w-9 items-center justify-center rounded-full border border-[#f0d18c]/20 bg-[#180f0c]/60 text-[#f5ead4]/85 backdrop-blur-xl transition hover:bg-[#180f0c]/85 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          {/* Printable A4 QR Poster */}
          <button
            onClick={onOpenQR}
            aria-label="დასაბეჭდი A4 QR კოდი"
            title="დასაბეჭდი A4 QR კოდი"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#f0d18c]/20 bg-[#180f0c]/60 text-[#f5ead4]/85 backdrop-blur-xl transition hover:bg-[#180f0c]/85 cursor-pointer"
          >
            <QrCode className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Collapsible Audio Volume Mixer Popover (Centered on Mobile, Top-Right on Desktop) */}
      {showAudioMixer && (
        <div className="fixed left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-3.5 top-[calc(max(0.6rem,env(safe-area-inset-top))+5.75rem)] sm:top-[calc(max(0.75rem,env(safe-area-inset-top))+3rem)] z-30 w-[min(92vw,17.5rem)] sm:w-64 rounded-2xl border border-[#f0d18c]/35 bg-[#150e0b]/92 p-3.5 text-[#f7f0e2] shadow-2xl backdrop-blur-xl space-y-3">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#f0d18c]">
            <span>ხმის რეგულაცია</span>
            <button
              onClick={() => setShowAudioMixer(false)}
              className="text-[#f5ead4]/60 hover:text-white cursor-pointer"
            >
              ✕
            </button>
          </div>

          {/* Christmas Music Volume */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1.5 text-[#f5ead4]/90">
                <Volume2 className="h-3.5 w-3.5 text-[#f0d18c]" />
                <span>მუსიკა</span>
              </span>
              <span className="font-mono text-[10px] text-[#f0d18c]">{musicVol}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={musicVol}
              onChange={(e) => {
                const v = Number(e.target.value);
                setMusicVol(v);
                audioEngine.setMusicVolume(v / 100);
                if (v > 0 && !musicOn) {
                  setMusicOn(audioEngine.toggleMusic(true));
                } else if (v === 0 && musicOn) {
                  setMusicOn(audioEngine.toggleMusic(false));
                }
              }}
              className="w-full accent-[#f0d18c] cursor-pointer h-1.5"
            />
          </div>

          {/* Train Chugging Volume */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1.5 text-[#f5ead4]/90">
                <TrainFront className="h-3.5 w-3.5 text-emerald-300" />
                <span>მატარებელი</span>
              </span>
              <span className="font-mono text-[10px] text-emerald-300">{trainVol}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={trainVol}
              onChange={(e) => {
                const v = Number(e.target.value);
                setTrainVol(v);
                audioEngine.setTrainVolume(v / 100);
                if (v > 0 && !trainOn) {
                  setTrainOn(audioEngine.toggleTrain(true));
                } else if (v === 0 && trainOn) {
                  setTrainOn(audioEngine.toggleTrain(false));
                }
              }}
              className="w-full accent-emerald-400 cursor-pointer h-1.5"
            />
          </div>
        </div>
      )}

      {/* Bottom-Left Compact Live New Year Countdown + Secret Easter Egg Counter */}
      <div className="pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-3.5 z-20 flex flex-col items-start gap-1.5">
        {secretCount > 0 && secretCount < 3 && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-[#180f0c]/80 px-3 py-1 text-[11px] font-bold text-amber-200 backdrop-blur-xl shadow-lg">
            <span>✨ საიდუმლო: {secretCount}/3</span>
          </div>
        )}
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#f0d18c]/25 bg-[#180f0c]/75 px-3 py-1.5 text-[11px] font-semibold text-[#f5ead4] backdrop-blur-xl shadow-lg">
          <Clock className="h-3 w-3 text-[#f0d18c]" />
          <span className="text-[#f0d18c]/85">{countdown.nextYear}-მდე:</span>
          <span className="font-mono font-bold text-[#fff8e8]">{countdown.text}</span>
        </div>
      </div>

      {/* Floating Celebration Toasts (Retry Approved / Secret Fireworks) */}
      {(retryApprovedBanner || fireworksToast) && (
        <div className="pointer-events-none fixed left-1/2 top-[calc(max(0.6rem,env(safe-area-inset-top))+6.1rem)] sm:top-[calc(max(0.75rem,env(safe-area-inset-top))+3.5rem)] z-40 -translate-x-1/2 flex flex-col items-center gap-2 w-[min(92vw,24rem)]">
          {retryApprovedBanner && (
            <div className="rounded-full border border-emerald-300/60 bg-emerald-950/90 px-4 py-2 text-center text-xs font-extrabold text-emerald-200 shadow-[0_10px_30px_rgba(16,185,129,0.45)] backdrop-blur-xl animate-bounce">
              🎉 ადმინმა მოგცა +1 ცდა! აირჩიე საჩუქარი!
            </div>
          )}
          {fireworksToast && (
            <div className="rounded-full border border-amber-300/65 bg-[#1d110a]/90 px-4 py-2 text-center text-xs font-extrabold text-amber-200 shadow-[0_10px_30px_rgba(251,191,36,0.45)] backdrop-blur-xl">
              🎆 საიდუმლო იპოვე! ფეიერვერკი გაშვებულია!
            </div>
          )}
        </div>
      )}

      {/* Bottom-Right Discreet Visible Admin Panel Button */}
      <button
        type="button"
        onClick={onOpenAdmin}
        aria-label="ადმინ პანელი"
        title="ადმინ პანელი"
        className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-3.5 z-30 inline-flex items-center gap-1.5 rounded-full border border-[#f0d18c]/30 bg-[#180f0c]/75 px-3.5 py-2 text-xs font-bold text-[#f0d18c] backdrop-blur-xl shadow-lg hover:bg-[#f0d18c] hover:text-[#18100d] transition-colors cursor-pointer"
      >
        <ShieldCheck className="h-3.5 w-3.5" />
        <span>ადმინი</span>
        {pendingRetryCount > 0 && (
          <span className="ml-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-extrabold text-white animate-pulse">
            {pendingRetryCount}
          </span>
        )}
      </button>

      {/* Minimal Floating "Back" Pill When Inspecting a Revealed Crystal Ornament */}
      {selectedOrnament && (
        <div className="fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-full border border-[#f0d18c]/35 bg-[#180f0c]/82 px-4 py-2 shadow-2xl backdrop-blur-xl">
          <button
            onClick={onBackFromOrnament}
            className="flex items-center gap-1.5 rounded-full bg-[#f0d18c]/15 px-3 py-1 text-xs font-medium text-[#f5d896] transition hover:bg-[#f0d18c]/25 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>უკან</span>
          </button>
          <span className="text-xs font-medium text-[#f7f0e2]">
            {selectedOrnament.title}
          </span>
          <button
            onClick={onFindNext}
            className="rounded-full border border-[#f0d18c]/25 px-2.5 py-1 text-[11px] text-[#f0d18c] transition hover:bg-[#f0d18c]/15 cursor-pointer"
          >
            შემდეგი →
          </button>
        </div>
      )}
    </>
  );
};
