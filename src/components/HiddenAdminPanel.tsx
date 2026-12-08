import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Lock,
  QrCode,
  Gift,
  Users,
  Percent,
  RotateCcw,
  Plus,
  Minus,
  Award,
  Printer,
  Unlock,
  Trash2,
  Upload,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import { HolidayAppState } from '../types/holiday';
import { removeImageBackgroundToPng } from '../lib/removeBgClient';

interface HiddenAdminPanelProps {
  isOpen: boolean;
  state: HolidayAppState;
  currentDeviceId: string;
  adminTestMode: boolean;
  onToggleAdminTestMode: () => void;
  onPreviewOutcome: (type: 'win' | 'prank' | 'loss3') => void;
  onRestoreOrnaments: () => void;
  onClose: () => void;
  onUpdateState: (next: HolidayAppState) => void;
  onResetAll: () => void;
  onUnlockCurrentDevice: () => void;
  onGrantExtraAttempts: (deviceId: string, extra: number) => void;
  onOpenPoster: () => void;
}

const OWNER_PASSWORD = 'Damaviwkda';

export const HiddenAdminPanel: React.FC<HiddenAdminPanelProps> = ({
  isOpen,
  state,
  currentDeviceId,
  adminTestMode,
  onToggleAdminTestMode,
  onPreviewOutcome,
  onRestoreOrnaments,
  onClose,
  onUpdateState,
  onResetAll,
  onUnlockCurrentDevice,
  onGrantExtraAttempts,
  onOpenPoster,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [pinError, setPinError] = useState('');
  const [newPrizeName, setNewPrizeName] = useState('');
  const [newPrizeDesc, setNewPrizeDesc] = useState('');
  const [newPrizeStock, setNewPrizeStock] = useState(2);
  const [newPrizeWeight, setNewPrizeWeight] = useState(15);
  const [newPrizeImage, setNewPrizeImage] = useState<string>('');
  const [processingBg, setProcessingBg] = useState(false);
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  if (!isOpen) return null;

  const deviceList = Object.values(state.devices).sort(
    (a, b) => new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime()
  );

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === OWNER_PASSWORD) {
      setUnlocked(true);
      setPinError('');
    } else {
      setPinError('არასწორი პაროლი');
    }
  };

  const resetQrScans = () => {
    const resetDevices = Object.fromEntries(
      Object.entries(state.devices).map(([id, dev]) => [
        id,
        { ...dev, scanCount: 0 },
      ])
    );
    onUpdateState({
      ...state,
      totalQrScans: 0,
      devices: resetDevices,
    });
  };

  const deletePrize = (id: string) => {
    onUpdateState({
      ...state,
      prizes: state.prizes.filter((p) => p.id !== id),
    });
  };

  const adjustPrizeStock = (id: string, delta: number) => {
    onUpdateState({
      ...state,
      prizes: state.prizes.map((p) =>
        p.id === id
          ? { ...p, totalStock: Math.max(p.wonCount, p.totalStock + delta) }
          : p
      ),
    });
  };

  const manualGrantPrize = (id: string) => {
    const prize = state.prizes.find((p) => p.id === id);
    if (!prize || prize.totalStock - prize.wonCount <= 0) return;
    onUpdateState({
      ...state,
      prizes: state.prizes.map((p) =>
        p.id === id ? { ...p, wonCount: p.wonCount + 1 } : p
      ),
    });
  };

  const updatePrizeWeight = (id: string, nextWeight: number) => {
    const safe = Math.max(1, Math.min(100, Math.round(nextWeight || 1)));
    onUpdateState({
      ...state,
      prizes: state.prizes.map((p) => (p.id === id ? { ...p, weight: safe } : p)),
    });
  };

  const handleNewPrizePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessingBg(true);
    try {
      const cleanPng = await removeImageBackgroundToPng(file);
      setNewPrizeImage(cleanPng);
    } finally {
      setProcessingBg(false);
      e.target.value = '';
    }
  };

  const handleReplacePrizePhoto = async (
    prizeId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessingBg(true);
    try {
      const cleanPng = await removeImageBackgroundToPng(file);
      onUpdateState({
        ...state,
        prizes: state.prizes.map((p) =>
          p.id === prizeId ? { ...p, images: [cleanPng] } : p
        ),
      });
    } finally {
      setProcessingBg(false);
      e.target.value = '';
    }
  };

  const handleAddPrize = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPrizeName.trim()) return;
    onUpdateState({
      ...state,
      prizes: [
        ...state.prizes,
        {
          id: `prize-${Date.now()}`,
          name: newPrizeName.trim(),
          description: newPrizeDesc.trim() || undefined,
          images: [newPrizeImage || './assets/prizes/chkhirebi.png'],
          totalStock: Math.max(1, Math.round(newPrizeStock || 1)),
          wonCount: 0,
          weight: Math.max(1, Math.min(100, Math.round(newPrizeWeight || 15))),
        },
      ],
    });
    setNewPrizeName('');
    setNewPrizeDesc('');
    setNewPrizeStock(2);
    setNewPrizeWeight(15);
    setNewPrizeImage('');
  };

  const totalWeight = state.prizes.reduce((s, p) => s + Math.max(1, p.weight ?? 15), 0);

  const totalRemaining = state.prizes.reduce(
    (s, p) => s + Math.max(0, p.totalStock - p.wonCount),
    0
  );
  const totalWon = state.prizes.reduce((s, p) => s + p.wonCount, 0);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-6"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-4xl max-h-[90dvh] rounded-[1.4rem] sm:rounded-[2rem] bg-[#12101B] border border-amber-300/30 text-white shadow-2xl overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 sm:px-6 sm:py-4 bg-white/5 border-b border-white/10">
            <div className="flex items-center gap-2 min-w-0">
              <Lock className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400 shrink-0" />
              <h2 className="font-serif-ka text-sm sm:text-lg font-bold text-amber-200 truncate">
                ადმინ პანელი
              </h2>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-full hover:bg-white/10 text-white/80 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {!unlocked ? (
            <form
              onSubmit={handlePinSubmit}
              className="p-8 max-w-sm mx-auto text-center space-y-4 my-8"
            >
              <div className="w-14 h-14 rounded-full bg-amber-400/15 border border-amber-400/40 text-amber-300 flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="font-serif-ka text-xl font-bold">შეიყვანე ადმინის პაროლი</h3>
              <p className="text-xs text-white/60">
                წვდომა მხოლოდ მფლობელისთვის
              </p>
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="პაროლი"
                autoFocus
                className="w-full px-4 py-3 rounded-2xl bg-white/10 border border-white/15 text-center text-base tracking-wide focus:outline-none focus:border-amber-400"
              />
              {pinError && (
                <div className="text-xs text-red-400 font-medium">{pinError}</div>
              )}
              <button
                type="submit"
                className="w-full py-3 rounded-full bg-amber-400 hover:bg-amber-300 text-[#191416] font-extrabold text-sm cursor-pointer"
              >
                შესვლა
              </button>
            </form>
          ) : (
            <div className="flex-1 overflow-y-auto overflow-x-hidden p-3.5 sm:p-6 space-y-5 sm:space-y-6 overscroll-contain">
              {/* ADMIN TEST MODE & FULL ACCESS CONTROLS */}
              <div className="p-5 rounded-2xl bg-gradient-to-r from-amber-500/15 to-emerald-500/10 border border-amber-300/35 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-extrabold text-amber-200">
                      🛠 ადმინის ტესტ-რეჟიმი (ყველაფერზე სრული წვდომა)
                    </div>
                    <div className="text-[11px] text-white/70 mt-0.5">
                      ჩართვისას შეძლებ შეუზღუდავად გახსნა ნებისმიერი საჩუქარი ბლოკის გარეშე
                    </div>
                  </div>
                  <button
                    onClick={onToggleAdminTestMode}
                    className={`px-5 py-2 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                      adminTestMode
                        ? 'bg-emerald-400 text-[#0B140E] shadow-lg'
                        : 'bg-white/15 text-white hover:bg-white/25'
                    }`}
                  >
                    {adminTestMode ? 'ჩართულია ✓' : 'გამორთულია'}
                  </button>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    onClick={() => onPreviewOutcome('win')}
                    className="px-3.5 py-2 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/40 text-emerald-200 text-xs font-bold cursor-pointer"
                  >
                    🎁 ტესტი: მოგება + ისარი
                  </button>
                  <button
                    onClick={() => onPreviewOutcome('prank')}
                    className="px-3.5 py-2 rounded-xl bg-amber-500/25 hover:bg-amber-500/40 text-amber-200 text-xs font-bold cursor-pointer"
                  >
                    👀 ტესტი: შეწყვეტა (Prank)
                  </button>
                  <button
                    onClick={() => onPreviewOutcome('loss3')}
                    className="px-3.5 py-2 rounded-xl bg-purple-500/25 hover:bg-purple-500/40 text-purple-200 text-xs font-bold cursor-pointer"
                  >
                    🎄 ტესტი: წაგება + დაბზრიალება
                  </button>
                  <button
                    onClick={onRestoreOrnaments}
                    className="px-3.5 py-2 rounded-xl bg-white/12 hover:bg-white/22 text-white text-xs font-bold cursor-pointer"
                  >
                    ✨ ბურთების აღდგენა
                  </button>
                </div>
              </div>

              {/* Top Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5 text-xs text-white/60">
                      <QrCode className="w-3.5 h-3.5 text-amber-400" />
                      <span>სულ QR სკანირება</span>
                    </div>
                    <button
                      onClick={resetQrScans}
                      title="QR სკანირებების განულება"
                      className="px-2 py-0.5 rounded-md bg-amber-400/15 hover:bg-amber-400/30 text-amber-300 text-[10px] font-bold cursor-pointer"
                    >
                      განულება
                    </button>
                  </div>
                  <div className="text-2xl font-extrabold text-amber-300 mt-1">
                    {state.totalQrScans}
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
                  <div className="flex items-center gap-1.5 text-xs text-white/60">
                    <Users className="w-3.5 h-3.5 text-sky-400" />
                    <span>უნიკალური ტელეფონი</span>
                  </div>
                  <div className="text-2xl font-extrabold text-white mt-1">
                    {deviceList.length}
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
                  <div className="flex items-center gap-1.5 text-xs text-white/60">
                    <Award className="w-3.5 h-3.5 text-emerald-400" />
                    <span>მოგებული პრიზი</span>
                  </div>
                  <div className="text-2xl font-extrabold text-emerald-300 mt-1">
                    {totalWon}
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
                  <div className="flex items-center gap-1.5 text-xs text-white/60">
                    <Gift className="w-3.5 h-3.5 text-rose-400" />
                    <span>დარჩენილი პრიზი</span>
                  </div>
                  <div className="text-2xl font-extrabold text-rose-300 mt-1">
                    {totalRemaining}
                  </div>
                </div>
              </div>

              {/* Win Probability Control (Default 22%) */}
              <div className="p-5 rounded-2xl bg-white/5 border border-amber-300/20 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-bold text-amber-200">
                    <Percent className="w-4 h-4 text-amber-400" />
                    <span>მოგების ალბათობა (საწყისი: 22%)</span>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-amber-400 text-[#191416] text-sm font-extrabold">
                    {state.winProbability}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={state.winProbability}
                  onChange={(e) =>
                    onUpdateState({
                      ...state,
                      winProbability: Number(e.target.value),
                    })
                  }
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-white/50">
                  <span>0% (არასდროს)</span>
                  <span>22% (რეკომენდებული ~18 ცდაზე)</span>
                  <span>100% (ყოველთვის)</span>
                </div>
              </div>

              {/* Physical Prizes Won vs Remaining + Per-Prize Drop Chance % */}
              <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-amber-200">
                    ფიზიკური საჩუქრები (მარაგი, ფოტო და მოგების შანსი %)
                  </h3>
                  <span className="text-[11px] text-white/55">
                    რაც დაბალია %, მით იშვიათად ამოვარდება
                  </span>
                </div>

                <div className="space-y-3">
                  {state.prizes.map((p) => {
                    const remaining = Math.max(0, p.totalStock - p.wonCount);
                    const weightVal = Math.max(1, p.weight ?? 15);
                    const sharePct = totalWeight > 0 ? Math.round((weightVal / totalWeight) * 100) : 0;
                    return (
                      <div
                        key={p.id}
                        className="p-3.5 rounded-xl bg-black/35 border border-white/10 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <label
                              className="relative group cursor-pointer shrink-0"
                              title="შეცვალე ფოტო (ფონი ავტომატურად მოეშორება)"
                            >
                              <img
                                src={p.images[0]}
                                alt={p.name}
                                className="w-12 h-12 rounded-xl object-contain bg-white/10 p-1 border border-white/10"
                              />
                              <span className="absolute inset-0 rounded-xl bg-black/65 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                                <Upload className="w-4 h-4 text-amber-300" />
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => handleReplacePrizePhoto(p.id, e)}
                              />
                            </label>
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-bold">{p.name}</span>
                                <span className="px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/35 text-amber-300 text-[10px] font-extrabold">
                                  შანსი: {sharePct}%
                                </span>
                              </div>
                              {p.description && (
                                <div className="text-[11px] text-white/75 mt-0.5">
                                  {p.description}
                                </div>
                              )}
                              <div className="text-[11px] text-white/60 mt-0.5">
                                მოგებული: <strong className="text-emerald-300">{p.wonCount}</strong> • დარჩენილი:{' '}
                                <strong className="text-amber-300">{remaining}</strong> (სულ: {p.totalStock})
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              onClick={() => adjustPrizeStock(p.id, -1)}
                              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                              title="მარაგის შემცირება"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => adjustPrizeStock(p.id, 1)}
                              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                              title="მარაგის დამატება"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => manualGrantPrize(p.id)}
                              disabled={remaining === 0}
                              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-300 text-xs font-bold disabled:opacity-40 cursor-pointer"
                            >
                              ხელით გაცემა
                            </button>
                            <button
                              onClick={() => deletePrize(p.id)}
                              className="p-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/40 text-red-300 cursor-pointer"
                              title="საჩუქრის წაშლა"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Intuitive Per-Prize Percentage Slider & Input */}
                        <div className="flex items-center gap-3 pt-1 border-t border-white/5">
                          <span className="text-[11px] text-white/60 shrink-0">
                            ამოვარდნის %:
                          </span>
                          <input
                            type="range"
                            min={1}
                            max={100}
                            value={weightVal}
                            onChange={(e) => updatePrizeWeight(p.id, Number(e.target.value))}
                            className="flex-1 accent-amber-400 cursor-pointer h-1.5"
                          />
                          <div className="flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-white/10 border border-white/15">
                            <input
                              type="number"
                              min={1}
                              max={100}
                              value={weightVal}
                              onChange={(e) => updatePrizeWeight(p.id, Number(e.target.value))}
                              className="w-10 bg-transparent text-center text-xs font-bold text-amber-300 focus:outline-none"
                            />
                            <span className="text-[10px] text-amber-300/80">%</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* FULL NEW PRIZE CREATOR (Name + Description + Stock + Chance % + Auto BG-Removal Photo!) */}
                <form
                  onSubmit={handleAddPrize}
                  className="p-4 rounded-2xl bg-gradient-to-br from-amber-500/10 to-emerald-500/5 border border-amber-300/25 space-y-3"
                >
                  <div className="flex items-center gap-2 text-xs font-extrabold text-amber-200">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>ახალი საჩუქრის დამატება (ფოტოს ფონი ავტომატურად მოეშორება)</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={newPrizeName}
                      onChange={(e) => setNewPrizeName(e.target.value)}
                      placeholder="საჩუქრის სახელი *"
                      required
                      className="px-3.5 py-2.5 rounded-xl bg-black/45 border border-white/15 text-xs focus:outline-none focus:border-amber-400"
                    />
                    <input
                      type="text"
                      value={newPrizeDesc}
                      onChange={(e) => setNewPrizeDesc(e.target.value)}
                      placeholder="აღწერა / ინფორმაცია (მაგ. არომატი, ზომა...)"
                      className="px-3.5 py-2.5 rounded-xl bg-black/45 border border-white/15 text-xs focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 items-center">
                    <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-black/45 border border-white/15 text-xs">
                      <span className="text-white/65">მარაგი:</span>
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={newPrizeStock}
                        onChange={(e) => setNewPrizeStock(Number(e.target.value))}
                        className="w-12 bg-transparent text-right font-bold text-white focus:outline-none"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-black/45 border border-white/15 text-xs">
                      <span className="text-white/65">შანსი (%):</span>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={newPrizeWeight}
                        onChange={(e) => setNewPrizeWeight(Number(e.target.value))}
                        className="w-12 bg-transparent text-right font-bold text-amber-300 focus:outline-none"
                      />
                    </label>
                    <label className="col-span-2 sm:col-span-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/18 border border-amber-300/35 text-xs font-bold text-amber-200 cursor-pointer transition">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{processingBg ? 'ფონი იშლება...' : newPrizeImage ? 'ფოტო მზადაა ✓' : 'ფოტოს ატვირთვა'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleNewPrizePhoto}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {newPrizeImage && (
                    <div className="flex items-center gap-3 p-2.5 rounded-xl bg-black/45 border border-emerald-400/30">
                      <img
                        src={newPrizeImage}
                        alt="ფონმოხსნილი პრევიუ"
                        className="w-14 h-14 object-contain drop-shadow-[0_0_12px_rgba(251,191,36,0.45)]"
                      />
                      <div className="text-[11px] text-emerald-200">
                        ფონი ავტომატურად მოეშორა! ასე ამოვა საჩუქარი ოქროსფერი ნათებიდან ✨
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={processingBg || !newPrizeName.trim()}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#f0d18c] to-[#c99b44] hover:brightness-105 disabled:opacity-45 text-[#191416] text-xs font-extrabold cursor-pointer transition"
                  >
                    + საჩუქრის დამატება
                  </button>
                </form>
              </div>

              {/* Per-Phone Device Logs */}
              <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                <h3 className="text-sm font-bold text-amber-200">
                  ტელეფონების სკანირების და გახსნის ისტორია
                </h3>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {deviceList.map((dev) => {
                    const allowed = dev.allowedOpens ?? 1;
                    const used = dev.opensUsed ?? (dev.hasOpenedGift ? 1 : 0);
                    const remainingTries = Math.max(0, allowed - used);
                    return (
                    <div
                      key={dev.deviceId}
                      className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-black/35 border border-white/10 text-xs"
                    >
                      <div>
                        <div className="font-mono text-[11px] text-amber-200">
                          {dev.deviceId.slice(0, 14)}...{' '}
                          {dev.deviceId === currentDeviceId && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 text-[10px]">
                              ეს მოწყობილობა
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-white/60 mt-0.5">
                          {dev.userAgentShort} • სკანირება: {dev.scanCount} • ცდები:{' '}
                          <strong className="text-amber-300">
                            {used}/{allowed}
                          </strong>{' '}
                          (დარჩა: {remainingTries})
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          onClick={() => onGrantExtraAttempts(dev.deviceId, 1)}
                          className="px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/35 text-amber-200 text-[11px] font-bold cursor-pointer"
                          title="მიანიჭე +1 დამატებითი ცდა ამ ტელეფონს"
                        >
                          +1 ცდა
                        </button>
                        <button
                          onClick={() => onGrantExtraAttempts(dev.deviceId, 3)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-400/20 hover:bg-emerald-400/35 text-emerald-200 text-[11px] font-bold cursor-pointer"
                          title="მიანიჭე +3 დამატებითი ცდა ამ ტელეფონს"
                        >
                          +3 ცდა
                        </button>
                        {dev.hasOpenedGift ? (
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                              dev.outcome?.type === 'win'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-white/10 text-white/80'
                            }`}
                          >
                            {dev.outcome?.type === 'win'
                              ? `მოიგო: ${dev.outcome.prizeName}`
                              : dev.outcome?.type === 'prank'
                              ? 'შეწყვეტა'
                              : 'წააგო'}
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full bg-sky-500/20 text-sky-300 text-[11px] font-bold">
                            გახსნის უფლება აქვს
                          </span>
                        )}
                      </div>
                    </div>
                    );
                  })}
                </div>
              </div>

              {/* Actions Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={onUnlockCurrentDevice}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-sky-500/20 hover:bg-sky-500/35 text-sky-200 text-xs font-bold cursor-pointer"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>ამ ტელეფონის განბლოკვა (ტესტი)</span>
                  </button>
                  <button
                    onClick={resetQrScans}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 text-xs font-bold cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>QR-ის განულება</span>
                  </button>
                  {!confirmResetAll ? (
                    <button
                      onClick={() => setConfirmResetAll(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-red-500/20 hover:bg-red-500/35 border border-red-400/30 text-red-200 text-xs font-bold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>ყველაფრის განულება</span>
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          onResetAll();
                          setConfirmResetAll(false);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-red-500 hover:bg-red-400 text-white text-xs font-extrabold shadow-lg cursor-pointer"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>დადასტურება: წაშალე ყველაფერი</span>
                      </button>
                      <button
                        onClick={() => setConfirmResetAll(false)}
                        className="px-3 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white/80 text-xs font-semibold cursor-pointer"
                      >
                        გაუქმება
                      </button>
                    </div>
                  )}
                </div>

                <button
                  onClick={onOpenPoster}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-[#191416] text-xs font-extrabold shadow-lg cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>A4 QR პოსტერი (/qr-poster)</span>
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
