import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Sparkles,
  RotateCw,
  ArrowUp,
  MapPin,
  Lock,
  PartyPopper,
  Eye,
  FileText,
  CheckCircle2,
  HeartHandshake,
} from 'lucide-react';
import { DrawOutcome, GiftHotspot } from '../types/holiday';
import { EXACT_COPY, LOCATION_DIRECTION_GIF } from '../data/holidayData';
import { audioEngine } from '../lib/audioEngine';
import { GiftChest3D } from './GiftChest3D';

interface GiftFlowModalProps {
  gift: GiftHotspot | null;
  hasAlreadyOpened: boolean;
  previousOutcome?: DrawOutcome;
  locationNote: string;
  retryRequested?: boolean;
  onRequestRetry?: (message: string) => void;
  onClose: () => void;
  onConfirmDraw: () => DrawOutcome;
  onClaimPrize: (prizeId: string) => void;
  onDeclinePrize: () => void;
  onSpinTree: () => void;
}

type FlowStep =
  | 'locked'
  | 'focus'
  | 'confirm1'
  | 'confirm2'
  | 'tap_to_open'
  | 'opening'
  | 'emerge'
  | 'details';

/**
 * Cross-platform tactile haptics:
 * - Android: synchronous navigator.vibrate()
 * - iPhone (iOS 17.4+ Safari): native Taptic Engine click via hidden <input type="checkbox" switch />
 */
function triggerHaptic(pattern: number | number[], iosSwitchLabel?: HTMLLabelElement | null) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore on browsers without Vibration API
  }
  try {
    if (iosSwitchLabel) {
      iosSwitchLabel.click();
    }
  } catch {
    // Ignore if unavailable
  }
}

export const GiftFlowModal: React.FC<GiftFlowModalProps> = ({
  gift,
  hasAlreadyOpened,
  previousOutcome,
  locationNote,
  retryRequested = false,
  onRequestRetry,
  onClose,
  onConfirmDraw,
  onClaimPrize,
  onDeclinePrize,
  onSpinTree,
}) => {
  const [step, setStep] = useState<FlowStep>('focus');
  const [chestPhase, setChestPhase] = useState<'closed' | 'tapping' | 'opening' | 'open'>('closed');
  const [tapCount, setTapCount] = useState(0);
  const [requiredTaps, setRequiredTaps] = useState(3);
  const [tapPulse, setTapPulse] = useState(0);
  const [outcome, setOutcome] = useState<DrawOutcome | null>(null);
  const [prankRevealed, setPrankRevealed] = useState(false);
  const [claimDecision, setClaimDecision] = useState<'pending' | 'claimed' | 'declined'>('pending');
  const [retryNote, setRetryNote] = useState('');
  const [retrySentLocal, setRetrySentLocal] = useState(false);
  const timersRef = useRef<number[]>([]);
  const drawFiredRef = useRef(false);
  const iosHapticLabelRef = useRef<HTMLLabelElement>(null);
  const iosHapticInputRef = useRef<HTMLInputElement>(null);

  // Ensure native HTML `switch` boolean attribute is set for iOS 17.4+ Safari Taptic Engine
  useEffect(() => {
    if (iosHapticInputRef.current) {
      iosHapticInputRef.current.setAttribute('switch', '');
    }
  }, []);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    clearTimers();
    if (!gift) return;
    drawFiredRef.current = false;
    setPrankRevealed(false);
    setClaimDecision('pending');
    setRetryNote('');
    setRetrySentLocal(false);
    setChestPhase('closed');
    setTapCount(0);
    setTapPulse(0);
    setRequiredTaps(3 + Math.floor(Math.random() * 2)); // 3 or 4 taps per box!
    if (hasAlreadyOpened) {
      setStep('locked');
      setOutcome(previousOutcome || null);
    } else {
      setStep('focus');
      setOutcome(null);
    }
    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gift?.id]);

  if (!gift) return null;

  // Enter interactive tap-to-open stage (box does NOT open by itself!)
  const startTapToOpen = () => {
    setTapCount(0);
    setTapPulse(0);
    setRequiredTaps(3 + Math.floor(Math.random() * 2)); // 3 or 4 taps
    setChestPhase('tapping');
    setStep('tap_to_open');
  };

  // Handle each user tap on the 3D chest: tactile phone vibration + 3D jolt + lid peek
  const handleChestTap = () => {
    if (step !== 'tap_to_open') return;
    const next = tapCount + 1;
    setTapCount(next);
    setTapPulse((p) => p + 1);
    audioEngine.playGiftShake(next);

    if (next < requiredTaps) {
      // Strong escalating haptic pulse on Android + native iOS Taptic Engine click
      const pattern =
        next === 1 ? [110] : next === 2 ? [140, 35, 140] : [180, 35, 180];
      triggerHaptic(pattern, iosHapticLabelRef.current);
      return;
    }

    // Final tap reached! Guard strictly against double-tap race conditions
    if (drawFiredRef.current) return;
    drawFiredRef.current = true;
    triggerHaptic([120, 40, 160, 40, 260], iosHapticLabelRef.current);
    setStep('opening');
    setChestPhase('open');
    audioEngine.playTreeSpinWhoosh();

    const tReveal = window.setTimeout(() => {
      const res = onConfirmDraw();
      setOutcome(res);
      if (res.type === 'win') {
        audioEngine.playWinFanfare();
        triggerHaptic([110, 40, 180], iosHapticLabelRef.current);
      } else {
        audioEngine.playPrankChime();
      }
      setStep('emerge');
    }, 1150);

    timersRef.current.push(tReveal);
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={step === 'opening' ? undefined : onClose}
        className="fixed inset-0 z-50 bg-[#060c09]/55 backdrop-blur-[3px] flex items-center justify-center px-3 py-[max(0.75rem,env(safe-area-inset-top))] sm:p-5 overflow-y-auto"
      >
        <motion.div
          key={tapPulse > 0 && step === 'tap_to_open' ? `shake-${tapPulse}` : 'modal'}
          initial={{ opacity: 0, scale: 0.92, y: 20 }}
          animate={
            step === 'tap_to_open' && tapPulse > 0
              ? { opacity: 1, scale: [1, 1.035, 0.975, 1], x: [0, -8, 8, -5, 4, 0], y: 0 }
              : { opacity: 1, scale: 1, x: 0, y: 0 }
          }
          exit={{ opacity: 0, scale: 0.94, y: 14 }}
          transition={
            step === 'tap_to_open' && tapPulse > 0
              ? { duration: 0.28, ease: 'easeOut' }
              : { type: 'spring', stiffness: 320, damping: 28 }
          }
          onClick={(e) => e.stopPropagation()}
          style={{
            background:
              'linear-gradient(180deg, rgba(16, 13, 11, 0.28) 0%, rgba(12, 10, 9, 0.36) 100%)',
          }}
          className="relative w-full max-w-md rounded-[1.6rem] sm:rounded-[2.2rem] backdrop-blur-md border border-[#f0d18c]/45 p-4 sm:p-7 text-center shadow-[0_28px_80px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,248,230,0.28)] max-h-[88dvh] overflow-y-auto overscroll-contain [&_h3]:text-[#fffdf7] [&_h3]:[text-shadow:0_2px_14px_rgba(0,0,0,0.95),0_1px_3px_rgba(0,0,0,0.95)] [&_p]:text-[#fffaf0] [&_p]:font-medium [&_p]:[text-shadow:0_2px_10px_rgba(0,0,0,0.95),0_1px_2px_rgba(0,0,0,0.9)]"
        >
          {/* Native iOS 17.4+ Safari Taptic Engine switch (must remain laid out with tiny opacity, not sr-only!) */}
          <label
            ref={iosHapticLabelRef}
            htmlFor="ios-haptic-switch"
            className="pointer-events-none fixed bottom-0 left-0 opacity-[0.01]"
            aria-hidden="true"
          >
            <input
              ref={iosHapticInputRef}
              id="ios-haptic-switch"
              type="checkbox"
              tabIndex={-1}
            />
          </label>
          {step !== 'opening' && (
            <button
              onClick={onClose}
              className="absolute top-4 right-4 z-20 p-2 rounded-full bg-white/[0.08] hover:bg-white/15 border border-[#f0d18c]/20 text-[#f5ead4]/80 transition-all hover:rotate-90 cursor-pointer"
              aria-label="დახურვა"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {/* LOCKED */}
          {step === 'locked' && (
            <div className="space-y-5 py-3">
              <div className="w-14 h-14 rounded-full bg-[#f0d18c]/10 border border-[#f0d18c]/30 text-[#f0d18c] flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="font-serif-ka text-xl font-bold text-[#f5d896]">
                ერთჯერადი გახსნა გამოყენებულია
              </h3>
              <p className="text-sm text-[#e8dfd0]/80 leading-relaxed">
                {EXACT_COPY.singleOpenLock}
              </p>

              {outcome && (
                <div className="p-4 rounded-2xl bg-white/[0.05] border border-[#f0d18c]/15 text-left space-y-1">
                  <div className="text-[11px] text-[#f0d18c] font-bold">
                    შენი შედეგი:
                  </div>
                  <div className="text-sm font-semibold text-white">
                    {outcome.headline}
                  </div>
                  <div className="text-xs text-[#e8dfd0]/70">{outcome.message}</div>
                </div>
              )}

              {onRequestRetry && outcome?.type !== 'win' && (
                <div className="p-3.5 rounded-2xl bg-amber-400/10 border border-amber-300/30 space-y-2.5 text-left">
                  {retryRequested || retrySentLocal ? (
                    <div className="text-center text-xs font-bold text-amber-200 py-1">
                      ⏳ მოთხოვნა გაგზავნილია — დაელოდე ადმინის დადასტურებას!
                    </div>
                  ) : (
                    <>
                      <p className="text-[11px] font-semibold text-amber-200">
                        🙏 გინდა კიდევ 1 შანსი? გაუგზავნე მოთხოვნა ადმინს:
                      </p>
                      <input
                        type="text"
                        maxLength={40}
                        value={retryNote}
                        onChange={(e) => setRetryNote(e.target.value)}
                        placeholder="მოკლე მინაწერი (არასავალდებულო, მაგ: გიო ვარ)"
                        className="w-full rounded-xl border border-white/20 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-white/45 outline-none focus:border-[#f0d18c]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onRequestRetry(retryNote);
                          setRetrySentLocal(true);
                        }}
                        className="w-full py-2.5 rounded-xl bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/45 text-amber-100 text-xs font-extrabold transition cursor-pointer"
                      >
                        🙏 მოითხოვე +1 ცდა
                      </button>
                    </>
                  )}
                </div>
              )}

              <button
                onClick={onClose}
                className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#e6c57a] to-[#c99b44] text-[#18100d] font-bold text-sm cursor-pointer"
              >
                ბუხრის ოთახში დაბრუნება
              </button>
            </div>
          )}

          {/* STEP 1: Focus with Real 3D Hinged Gift Box */}
          {step === 'focus' && (
            <div className="space-y-5 py-1">
              <GiftChest3D
                boxColor={gift.boxColor}
                ribbonColor={gift.ribbonColor}
                phase="closed"
                onClick={() => setStep('confirm2')}
              />

              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f0d18c]/12 border border-[#f0d18c]/30 text-[#f0d18c] text-[11px] font-bold">
                  <Sparkles className="w-3 h-3" />
                  <span>{gift.label}</span>
                </span>
                <h3 className="font-serif-ka text-2xl font-bold text-[#fff8ea] mt-2.5">
                  საიდუმლო საახალწლო ყუთი
                </h3>
                <p className="text-xs sm:text-sm font-medium text-[#f5ebd8] mt-1.5">
                  არავინ იცის რა იმალება შიგნით — გახსენი და გამოსცადე იღბალი!
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={onClose}
                  className="flex-1 py-3 rounded-full bg-black/32 hover:bg-black/48 border border-white/35 text-white text-sm font-semibold backdrop-blur-md [text-shadow:0_1px_4px_rgba(0,0,0,0.85)] transition cursor-pointer"
                >
                  სხვა ყუთი
                </button>
                <button
                  onClick={() => setStep('confirm2')}
                  className="flex-1 py-3 rounded-full bg-gradient-to-r from-[#f0d18c] to-[#c99b44] text-[#18100d] text-sm font-extrabold shadow-[0_10px_30px_rgba(240,209,140,0.35)] cursor-pointer"
                >
                  გახსნა
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: Confirm 1 */}
          {step === 'confirm1' && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6 py-5"
            >
              <div className="text-4xl text-[#f0d18c]">🎁</div>
              <h3 className="font-serif-ka text-xl sm:text-2xl font-bold text-[#f7f0e2] leading-snug">
                {EXACT_COPY.confirmStep1}
              </h3>
              <div className="flex gap-3">
                <button
                  onClick={onClose}
                  className="flex-1 py-3 rounded-full bg-white/[0.06] hover:bg-white/12 border border-white/10 text-[#f5ead4] text-sm font-semibold cursor-pointer"
                >
                  არა
                </button>
                <button
                  onClick={() => setStep('confirm2')}
                  className="flex-1 py-3 rounded-full bg-gradient-to-r from-[#f0d18c] to-[#c99b44] text-[#18100d] text-sm font-extrabold cursor-pointer"
                >
                  კი
                </button>
              </div>
            </motion.div>
          )}

          {/* STEP 3: Confirm 2 */}
          {step === 'confirm2' && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6 py-5"
            >
              <div className="text-4xl text-[#f0d18c]">✨</div>
              <h3 className="font-serif-ka text-xl sm:text-2xl font-bold text-[#f7f0e2] leading-snug">
                {EXACT_COPY.confirmStep2}
              </h3>
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={onClose}
                  className="flex-1 py-3 rounded-full bg-white/[0.06] hover:bg-white/12 border border-white/10 text-[#f5ead4] text-sm font-medium cursor-pointer"
                >
                  უკან დაბრუნება
                </button>
                <button
                  onClick={startTapToOpen}
                  className="flex-1 py-3 rounded-full bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 text-[#18100d] text-sm font-extrabold shadow-[0_0_32px_rgba(251,191,36,0.5)] cursor-pointer"
                >
                  კი, გავხსნათ!
                </button>
              </div>
            </motion.div>
          )}

          {/* STEP 4, 5 & 6: TAP 3-4 TIMES (WITH HAPTIC VIBRATION) -> GOLDEN LIGHT -> PRIZE RISES! */}
          {(step === 'tap_to_open' || step === 'opening' || step === 'emerge') && (
            <div className="space-y-4 py-2">
              <div className="relative">
                {/* Interactive 3D Hinged Chest — user taps 3-4 times to crack it open! */}
                <GiftChest3D
                  boxColor={gift.boxColor}
                  ribbonColor={gift.ribbonColor}
                  phase={chestPhase}
                  tapProgress={requiredTaps > 0 ? tapCount / requiredTaps : 0}
                  tapPulse={tapPulse}
                  onClick={step === 'tap_to_open' ? handleChestTap : undefined}
                />

                {/* Subtle twinkling 4-point sparkles */}
                <motion.div
                  animate={{ opacity: [0.4, 1, 0.5], scale: [0.85, 1.25, 0.9] }}
                  transition={{ duration: 0.9, repeat: Infinity }}
                  className="pointer-events-none absolute top-4 left-7 text-2xl text-amber-200 drop-shadow-[0_0_12px_#fde68a]"
                >
                  ✦
                </motion.div>
                <motion.div
                  animate={{ opacity: [0.3, 1, 0.4], scale: [0.8, 1.3, 0.85] }}
                  transition={{ duration: 1.1, repeat: Infinity, delay: 0.25 }}
                  className="pointer-events-none absolute bottom-10 right-7 text-2xl text-amber-200 drop-shadow-[0_0_12px_#fde68a]"
                >
                  ✦
                </motion.div>

                {/* PRIZE / OUTCOME RISING DIRECTLY OUT OF THE GOLDEN LIGHT (ZERO WHITE BACKGROUND!) */}
                {step === 'emerge' && outcome && (
                  <motion.div
                    initial={{ opacity: 0, y: 95, scale: 0.35 }}
                    animate={{ opacity: 1, y: -14, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 170, damping: 16 }}
                    className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
                  >
                    {/* Golden Halo Aura Behind Rising Cutout Prize */}
                    <div className="absolute w-48 h-48 rounded-full bg-[radial-gradient(circle,rgba(255,232,140,0.62)_0%,rgba(255,196,72,0.22)_48%,transparent_72%)] blur-md" />

                    {outcome.prizeImages && outcome.prizeImages.length > 0 ? (
                      <motion.div
                        animate={{ y: [0, -8, 0] }}
                        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                        className="relative z-10 flex items-center justify-center gap-3 px-4"
                      >
                        {outcome.prizeImages.map((img) => (
                          <img
                            key={img}
                            src={img}
                            alt={outcome.prizeName || outcome.headline}
                            className={`object-contain drop-shadow-[0_14px_28px_rgba(255,215,100,0.65)] ${
                              outcome.prizeImages!.length > 1
                                ? 'max-h-32 max-w-[44%]'
                                : 'max-h-40 max-w-[78%]'
                            }`}
                          />
                        ))}
                      </motion.div>
                    ) : (
                      <motion.div
                        animate={{ y: [0, -7, 0] }}
                        transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                        className="relative z-10 text-6xl drop-shadow-[0_10px_25px_rgba(255,220,120,0.75)]"
                      >
                        {outcome.type === 'prank' ? '🎁' : '🎄'}
                      </motion.div>
                    )}
                  </motion.div>
                )}
              </div>

              {step === 'tap_to_open' && (
                <label
                  htmlFor="ios-haptic-switch"
                  onClick={handleChestTap}
                  className="block w-full py-3.5 rounded-full bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 text-[#18100d] font-extrabold text-sm shadow-[0_0_28px_rgba(251,191,36,0.45)] active:scale-95 transition cursor-pointer select-none"
                >
                  👆 შეეხე ყუთს გასახსნელად ✨
                </label>
              )}

              {step === 'opening' && (
                <div className="font-serif-ka text-lg font-bold text-[#f5d896] animate-pulse">
                  ყუთი იხსნება... შუქი ამოდის ✨
                </div>
              )}

              {/* EMERGE CONTROLS: View Details for Win / Application Number for Prank / Loss */}
              {step === 'emerge' && outcome && (
                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.25 }}
                  className="space-y-3.5"
                >
                  {outcome.type === 'win' ? (
                    <>
                      <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-400/20 border border-amber-300/50 text-amber-200 text-xs font-extrabold">
                        <PartyPopper className="w-3.5 h-3.5" />
                        <span>გილოცავთ მოგებას!</span>
                      </div>
                      <h3 className="font-serif-ka text-2xl sm:text-3xl font-bold text-[#f5d896]">
                        {outcome.prizeName}
                      </h3>
                      {outcome.prizeDescription && (
                        <p className="text-xs sm:text-sm text-[#e8dfd0]/85 leading-relaxed px-2">
                          {outcome.prizeDescription}
                        </p>
                      )}
                      <button
                        onClick={() => setStep('details')}
                        className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-full bg-gradient-to-r from-[#f0d18c] via-[#ffe29a] to-[#c99b44] text-[#18100d] font-extrabold text-sm shadow-[0_10px_32px_rgba(240,209,140,0.45)] hover:brightness-105 transition cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                        <span>დეტალების ნახვა</span>
                      </button>
                    </>
                  ) : outcome.type === 'prank' ? (
                    <>
                      <h3 className="font-serif-ka text-xl sm:text-2xl font-bold text-[#f5d896] leading-snug">
                        {outcome.message}
                      </h3>
                      {!prankRevealed ? (
                        <motion.button
                          whileHover={{ scale: 1.03 }}
                          whileTap={{ scale: 0.96 }}
                          onClick={() => {
                            setPrankRevealed(true);
                            audioEngine.playWinFanfare();
                          }}
                          className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-full bg-gradient-to-r from-[#f0d18c] to-[#c99b44] text-[#18100d] font-extrabold text-sm shadow-[0_8px_24px_rgba(240,209,140,0.35)] cursor-pointer"
                        >
                          <FileText className="w-4 h-4" />
                          <span>{outcome.prankButtonText || 'ნახე განაცხადის ნომერი'}</span>
                        </motion.button>
                      ) : (
                        <motion.div
                          initial={{ opacity: 0, y: 10, scale: 0.94 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          className="p-4 rounded-2xl bg-amber-400/15 border border-amber-300/40 text-[#f7f0e2] font-semibold text-base leading-relaxed"
                        >
                          {outcome.prankReveal}
                        </motion.div>
                      )}
                      {onRequestRetry && (
                        <div className="p-3 rounded-2xl bg-amber-400/10 border border-amber-300/30 space-y-2 text-left">
                          {retryRequested || retrySentLocal ? (
                            <div className="text-center text-xs font-bold text-amber-200 py-0.5">
                              ⏳ მოთხოვნა გაგზავნილია — დაელოდე ადმინს!
                            </div>
                          ) : (
                            <>
                              <input
                                type="text"
                                maxLength={40}
                                value={retryNote}
                                onChange={(e) => setRetryNote(e.target.value)}
                                placeholder="ვინ ხარ? (არასავალდებულო, მაგ: გიო)"
                                className="w-full rounded-xl border border-white/20 bg-black/40 px-3 py-1.5 text-xs text-white placeholder:text-white/45 outline-none focus:border-[#f0d18c]"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  onRequestRetry(retryNote);
                                  setRetrySentLocal(true);
                                }}
                                className="w-full py-2 rounded-xl bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/45 text-amber-100 text-xs font-extrabold transition cursor-pointer"
                              >
                                🙏 მოითხოვე კიდევ 1 ცდა
                              </button>
                            </>
                          )}
                        </div>
                      )}
                      <button
                        onClick={onClose}
                        className="w-full py-2.5 rounded-full bg-white/[0.06] hover:bg-white/12 border border-white/10 text-[#f5ead4] text-sm font-medium cursor-pointer"
                      >
                        დახურვა
                      </button>
                    </>
                  ) : (
                    <>
                      <h3 className="font-serif-ka text-xl font-bold text-[#f5d896]">
                        {outcome.headline}
                      </h3>
                      <p className="text-sm sm:text-base text-[#f5ead4]/90 leading-relaxed">
                        {outcome.message}
                      </p>
                      {outcome.allowTreeSpinAction && (
                        <motion.button
                          whileHover={{ scale: 1.03 }}
                          whileTap={{ scale: 0.96 }}
                          onClick={() => {
                            onClose();
                            onSpinTree();
                          }}
                          className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-full bg-gradient-to-r from-[#f0d18c] to-[#c99b44] text-[#18100d] font-extrabold text-sm cursor-pointer"
                        >
                          <RotateCw className="w-4 h-4" />
                          <span>დააბზრიალე ნაძვის ხე 🎄</span>
                        </motion.button>
                      )}
                      {onRequestRetry && (
                        <div className="p-3 rounded-2xl bg-amber-400/10 border border-amber-300/30 space-y-2 text-left">
                          {retryRequested || retrySentLocal ? (
                            <div className="text-center text-xs font-bold text-amber-200 py-0.5">
                              ⏳ მოთხოვნა გაგზავნილია — დაელოდე ადმინს!
                            </div>
                          ) : (
                            <>
                              <input
                                type="text"
                                maxLength={40}
                                value={retryNote}
                                onChange={(e) => setRetryNote(e.target.value)}
                                placeholder="ვინ ხარ? (არასავალდებულო, მაგ: გიო)"
                                className="w-full rounded-xl border border-white/20 bg-black/40 px-3 py-1.5 text-xs text-white placeholder:text-white/45 outline-none focus:border-[#f0d18c]"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  onRequestRetry(retryNote);
                                  setRetrySentLocal(true);
                                }}
                                className="w-full py-2 rounded-xl bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/45 text-amber-100 text-xs font-extrabold transition cursor-pointer"
                              >
                                🙏 მოითხოვე კიდევ 1 ცდა
                              </button>
                            </>
                          )}
                        </div>
                      )}
                      <button
                        onClick={onClose}
                        className="w-full py-2.5 rounded-full bg-white/[0.06] hover:bg-white/12 border border-white/10 text-[#f5ead4] text-sm font-medium cursor-pointer"
                      >
                        დახურვა
                      </button>
                    </>
                  )}
                </motion.div>
              )}
            </div>
          )}

          {/* STEP 6: WIN DETAILS & LOCATION PANEL (Shown after clicking "დეტალების ნახვა") */}
          {step === 'details' && outcome && outcome.type === 'win' && (
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 280, damping: 24 }}
              className="space-y-4 py-1"
            >
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-400/20 border border-amber-300/50 text-amber-200 text-xs font-extrabold">
                <PartyPopper className="w-4 h-4" />
                <span>მოგების დეტალები</span>
              </div>

              <h3 className="font-serif-ka text-2xl sm:text-3xl font-bold text-[#f5d896]">
                {outcome.prizeName}
              </h3>

              {outcome.prizeDescription && (
                <p className="text-xs sm:text-sm text-[#e8dfd0]/85 leading-relaxed px-2">
                  {outcome.prizeDescription}
                </p>
              )}

              {/* Transparent-background prize floating on a warm subtle glow (NO white box!) */}
              {outcome.prizeImages && outcome.prizeImages.length > 0 && (
                <div className="relative py-3 flex items-center justify-center gap-4">
                  <div className="pointer-events-none absolute w-40 h-40 rounded-full bg-[radial-gradient(circle,rgba(240,209,140,0.32)_0%,transparent_72%)] blur-md" />
                  {outcome.prizeImages.map((img) => (
                    <img
                      key={img}
                      src={img}
                      alt={outcome.prizeName}
                      className={`relative z-10 object-contain drop-shadow-[0_12px_22px_rgba(240,209,140,0.45)] ${
                        outcome.prizeImages!.length > 1 ? 'max-h-28 max-w-[44%]' : 'max-h-36 max-w-[75%]'
                      }`}
                    />
                  ))}
                </div>
              )}

              {/* Decision: Claim Prize vs Leave for Next Participant */}
              {claimDecision === 'pending' && (
                <div className="space-y-3 pt-1">
                  <p className="text-xs sm:text-sm text-[#e8dfd0]/85 leading-relaxed">
                    გსურს ამ საჩუქრის აღება თუ სხვა მონაწილეს დაუტოვებ?
                  </p>
                  <button
                    onClick={() => {
                      if (outcome.prizeId) onClaimPrize(outcome.prizeId);
                      setClaimDecision('claimed');
                      audioEngine.playWinFanfare();
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-full bg-gradient-to-r from-[#f0d18c] via-[#ffe29a] to-[#c99b44] text-[#18100d] font-extrabold text-sm shadow-[0_10px_32px_rgba(240,209,140,0.45)] hover:brightness-105 transition cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>საჩუქრის აღება</span>
                  </button>
                  <button
                    onClick={() => {
                      onDeclinePrize();
                      setClaimDecision('declined');
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-full bg-white/[0.08] hover:bg-white/15 border border-[#f0d18c]/25 text-[#f5ead4] font-semibold text-sm transition cursor-pointer"
                  >
                    <HeartHandshake className="w-4 h-4 text-[#f0d18c]" />
                    <span>არ მინდა, სხვას დავუტოვებ</span>
                  </button>
                </div>
              )}

              {/* Claimed: Show Pickup Address & Direction GIF */}
              {claimDecision === 'claimed' && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-3.5"
                >
                  <p className="text-sm sm:text-base font-semibold text-[#f7f0e2] leading-relaxed">
                    {outcome.message}
                  </p>

                  <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-amber-400/10 border border-[#f0d18c]/30 text-left text-xs sm:text-sm text-[#f7efe0] leading-relaxed">
                    <MapPin className="w-4 h-4 text-[#f0d18c] shrink-0 mt-0.5" />
                    <span>{locationNote}</span>
                  </div>

                  <div className="relative rounded-2xl overflow-hidden border border-[#f0d18c]/45 shadow-2xl">
                    <img
                      src={LOCATION_DIRECTION_GIF}
                      alt="მიმართულება საჩუქრის ასაღებად"
                      className="w-full h-44 object-cover"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent flex flex-col items-center justify-end pb-3">
                      <div className="animate-arrow-forward flex flex-col items-center">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#f0d18c] to-[#fff1c2] text-[#18100d] flex items-center justify-center shadow-[0_0_24px_rgba(240,209,140,0.95)]">
                          <ArrowUp className="w-5 h-5 stroke-[3]" />
                        </div>
                        <span className="mt-1 px-3 py-0.5 rounded-full bg-black/75 text-[#f5d896] text-[11px] font-bold">
                          პირდაპირ ამ მიმართულებით ↑
                        </span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Declined: Stock Preserved for Next Participant */}
              {claimDecision === 'declined' && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-300/35 text-[#f7f0e2] space-y-1.5"
                >
                  <div className="text-base font-bold text-emerald-200">
                    მადლობა სიკეთისთვის! 🎄✨
                  </div>
                  <p className="text-xs sm:text-sm text-[#e8dfd0]/85 leading-relaxed">
                    საჩუქარი ბაზაში დარჩა და სხვა მონაწილეს შეეძლება მისი მოგება!
                  </p>
                </motion.div>
              )}

              <button
                onClick={onClose}
                className="w-full py-3 rounded-full bg-white/[0.08] hover:bg-white/15 border border-white/10 text-[#f5ead4] text-sm font-medium cursor-pointer"
              >
                დახურვა
              </button>
            </motion.div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
