import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Lock,
  Gift,
  Users,
  Percent,
  RotateCcw,
  Plus,
  Minus,
  Printer,
  Unlock,
  Trash2,
  Upload,
  Sparkles,
  Cloud,
  Save,
  CheckCircle2,
  RefreshCw,
  PauseCircle,
  PlayCircle,
  BarChart3,
  Trophy,
  Eye,
  EyeOff,
  Search,
  AlertTriangle,
} from 'lucide-react';
import { HolidayAppState } from '../types/holiday';
import { removeImageBackgroundToPng } from '../lib/removeBgClient';
import { getCloudDbUrl, setCloudDbUrl } from '../lib/cloudSync';
import { getPrizeClaimedCount, getPrizeRemainingStock } from '../lib/storageRepo';

interface HiddenAdminPanelProps {
  isOpen: boolean;
  state: HolidayAppState;
  currentDeviceId: string;
  cloudConnected: boolean;
  adminTestMode: boolean;
  onToggleAdminTestMode: () => void;
  onPreviewOutcome: (type: 'win' | 'prank' | 'loss3') => void;
  onRestoreOrnaments: () => void;
  onClose: () => void;
  onSaveConfig: (next: HolidayAppState) => Promise<boolean>;
  onRefreshCloud: () => Promise<void>;
  onResetAll: () => Promise<void>;
  onUnlockDevice: (deviceId: string, fingerprint?: string) => Promise<void>;
  onGrantExtraAttempts: (deviceId: string, extra: number, fingerprint?: string) => Promise<void>;
  onRejectRetry: (deviceId: string) => Promise<void>;
  onSetDeviceForcedPrize: (deviceId: string, prizeId: string) => Promise<void>;
  onDeleteClaim: (claimId: string) => Promise<void>;
  onClearAllDevices: () => Promise<void>;
  onAdminUnlocked: () => void;
  onHideAdminOnThisDevice: () => void;
  onOpenPoster: () => void;
}

const OWNER_PASSWORD = 'Damaviwkda';
type AdminTab = 'stats' | 'prizes' | 'odds' | 'devices';

export const HiddenAdminPanel: React.FC<HiddenAdminPanelProps> = ({
  isOpen,
  state,
  currentDeviceId,
  cloudConnected,
  adminTestMode,
  onToggleAdminTestMode,
  onPreviewOutcome,
  onRestoreOrnaments,
  onClose,
  onSaveConfig,
  onRefreshCloud,
  onResetAll,
  onUnlockDevice,
  onGrantExtraAttempts,
  onRejectRetry,
  onSetDeviceForcedPrize,
  onDeleteClaim,
  onClearAllDevices,
  onAdminUnlocked,
  onHideAdminOnThisDevice,
  onOpenPoster,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [pinError, setPinError] = useState('');
  const [activeTab, setActiveTab] = useState<AdminTab>('stats');

  // Local editable draft so Admin can tweak multiple things and click explicit SAVE!
  const [draft, setDraft] = useState<HolidayAppState>(state);
  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<'idle' | 'saved' | 'error'>('idle');
  const [refreshing, setRefreshing] = useState(false);

  // Add new prize form
  const [newPrizeName, setNewPrizeName] = useState('');
  const [newPrizeDesc, setNewPrizeDesc] = useState('');
  const [newPrizeStock, setNewPrizeStock] = useState(2);
  const [newPrizeWeight, setNewPrizeWeight] = useState(15);
  const [newPrizeImage, setNewPrizeImage] = useState('');
  const [processingBg, setProcessingBg] = useState(false);

  // Add new bluff form
  const [bluffHeadline, setBluffHeadline] = useState('');
  const [bluffMessage, setBluffMessage] = useState('');
  const [bluffBtnText, setBluffBtnText] = useState('');
  const [bluffRevealText, setBluffRevealText] = useState('');

  // Device filter & confirmations
  const [deviceQuery, setDeviceQuery] = useState('');
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [cloudUrlInput, setCloudUrlInput] = useState(() => getCloudDbUrl());

  // Sync draft with live state when panel opens or when not dirty
  useEffect(() => {
    if (!isDirty) {
      setDraft(state);
    } else {
      // Keep live devices/claims/scans fresh even while editing config draft!
      setDraft((prev) => ({
        ...prev,
        devices: state.devices,
        claims: state.claims,
        fingerprints: state.fingerprints,
        totalQrScans: state.totalQrScans,
      }));
    }
  }, [state, isDirty]);

  const updateDraft = (updater: (prev: HolidayAppState) => HolidayAppState) => {
    setDraft((prev) => updater(prev));
    setIsDirty(true);
    setSaveFeedback('idle');
  };

  const handleExplicitSave = async () => {
    setSaving(true);
    setSaveFeedback('idle');
    try {
      const ok = await onSaveConfig(draft);
      if (ok) {
        setIsDirty(false);
        setSaveFeedback('saved');
        window.setTimeout(() => setSaveFeedback('idle'), 3500);
      } else {
        setSaveFeedback('error');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshCloud();
      setIsDirty(false);
    } finally {
      setRefreshing(false);
    }
  };

  const pendingRetryCount = useMemo(
    () => Object.values(state.devices || {}).filter((d) => d.retryRequested).length,
    [state.devices]
  );

  const deviceList = useMemo(() => {
    const q = deviceQuery.trim().toLowerCase();
    return Object.values(state.devices || {})
      .filter((d) => {
        if (!q) return true;
        return (
          d.deviceId.toLowerCase().includes(q) ||
          (d.visitorName || '').toLowerCase().includes(q) ||
          (d.retryMessage || '').toLowerCase().includes(q) ||
          (d.deviceModel || '').toLowerCase().includes(q) ||
          d.userAgentShort.toLowerCase().includes(q) ||
          (d.outcome?.prizeName || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.retryRequested && !b.retryRequested) return -1;
        if (!a.retryRequested && b.retryRequested) return 1;
        return new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime();
      });
  }, [state.devices, deviceQuery]);

  const claimsList = useMemo(
    () =>
      Object.values(state.claims || {}).sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      ),
    [state.claims]
  );

  const totalStockAll = draft.prizes.reduce((s, p) => s + p.totalStock, 0);
  const totalRemainingAll = draft.prizes.reduce(
    (s, p) => s + getPrizeRemainingStock(p, state.claims),
    0
  );
  const totalClaimedAll = Math.max(0, totalStockAll - totalRemainingAll);

  if (!isOpen) return null;

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === OWNER_PASSWORD) {
      setUnlocked(true);
      setPinError('');
      onAdminUnlocked();
    } else {
      setPinError('არასწორი პაროლი');
    }
  };

  const handleNewPrizePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessingBg(true);
    try {
      const cleanImg = await removeImageBackgroundToPng(file);
      setNewPrizeImage(cleanImg);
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
      const cleanImg = await removeImageBackgroundToPng(file);
      updateDraft((prev) => ({
        ...prev,
        prizes: prev.prizes.map((p) => (p.id === prizeId ? { ...p, images: [cleanImg] } : p)),
      }));
    } finally {
      setProcessingBg(false);
      e.target.value = '';
    }
  };

  const persistNow = async (next: HolidayAppState) => {
    setDraft(next);
    setSaving(true);
    setSaveFeedback('idle');
    try {
      const ok = await onSaveConfig(next);
      setIsDirty(!ok);
      setSaveFeedback(ok ? 'saved' : 'error');
      if (ok) window.setTimeout(() => setSaveFeedback('idle'), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleAddPrize = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPrizeName.trim()) return;
    const next: HolidayAppState = {
      ...draft,
      prizes: [
        ...draft.prizes,
        {
          id: `prize-${Date.now()}`,
          name: newPrizeName.trim(),
          description: newPrizeDesc.trim() || undefined,
          images: [newPrizeImage || './assets/prizes/chkhirebi.png'],
          totalStock: Math.max(1, Math.round(newPrizeStock || 1)),
          wonCount: 0,
          weight: Math.max(1, Math.min(100, Math.round(newPrizeWeight || 15))),
          active: true,
        },
      ],
    };
    setNewPrizeName('');
    setNewPrizeDesc('');
    setNewPrizeStock(2);
    setNewPrizeWeight(15);
    setNewPrizeImage('');
    void persistNow(next);
  };

  const handleAddBluff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bluffMessage.trim()) return;
    const next: HolidayAppState = {
      ...draft,
      bluffOutcomes: [
        ...(draft.bluffOutcomes || []),
        {
          id: `bluff-${Date.now()}`,
          headline: bluffHeadline.trim() || 'სიურპრიზი... 😅',
          message: bluffMessage.trim(),
          revealButtonText: bluffBtnText.trim() || undefined,
          revealText: bluffRevealText.trim() || undefined,
        },
      ],
    };
    setBluffHeadline('');
    setBluffMessage('');
    setBluffBtnText('');
    setBluffRevealText('');
    void persistNow(next);
  };

  const formatTime = (iso?: string) => {
    if (!iso) return '-';
    try {
      const d = new Date(iso);
      return d.toLocaleString('ka-GE', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-md p-0 sm:p-4">
      <div className="relative flex h-[92dvh] sm:h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-[#f0d18c]/35 bg-[#101815] text-[#f7f2e8] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#0b120f] px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#f0d18c]/15 text-[#f0d18c]">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#fff8e8]">ადმინ მართვის პანელი</h2>
              <div className="flex items-center gap-1.5 text-[11px]">
                <span
                  className={`inline-block h-2 w-2 rounded-full ${
                    cloudConnected ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                <span className="text-white/65">
                  {cloudConnected ? 'Firebase ონლაინ სინქრონიზაცია' : 'ოფლაინ რეჟიმი'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {unlocked && (
              <button
                onClick={handleManualRefresh}
                disabled={refreshing}
                title="განახლება სერვერიდან"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/80 hover:bg-white/10"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button
              onClick={onClose}
              aria-label="დახურვა"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/80 hover:bg-red-500/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Password Gate */}
        {!unlocked ? (
          <div className="flex flex-1 flex-col items-center justify-center p-6">
            <form onSubmit={handlePinSubmit} className="w-full max-w-xs space-y-4 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f0d18c]/15 text-[#f0d18c]">
                <Lock className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold">შეიყვანე ადმინის პაროლი</h3>
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="პაროლი..."
                autoFocus
                className="w-full rounded-xl border border-[#f0d18c]/35 bg-[#0a100e] px-4 py-3 text-center text-sm text-white outline-none focus:border-[#f0d18c]"
              />
              {pinError && <p className="text-xs font-medium text-red-400">{pinError}</p>}
              <button
                type="submit"
                className="w-full rounded-xl bg-gradient-to-r from-[#e6c57a] to-[#c99b44] py-3 text-sm font-bold text-[#141008]"
              >
                შესვლა
              </button>
            </form>
          </div>
        ) : (
          <>
            {/* Mobile-Friendly 4-Tab Bar */}
            <div className="grid grid-cols-4 gap-1 border-b border-white/10 bg-[#0d1512] p-2">
              {[
                { id: 'stats' as const, label: 'სტატისტიკა', icon: BarChart3 },
                { id: 'prizes' as const, label: `პრიზები (${draft.prizes.length})`, icon: Gift },
                { id: 'odds' as const, label: 'შანსი & ტექსტი', icon: Percent },
                { id: 'devices' as const, label: `ხალხი (${deviceList.length})`, icon: Users },
              ].map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setActiveTab(t.id)}
                    className={`relative flex flex-col items-center justify-center gap-1 rounded-xl py-2 px-1 text-[11px] font-semibold transition ${
                      active
                        ? 'bg-[#f0d18c]/20 text-[#ffe39c] border border-[#f0d18c]/40'
                        : 'text-white/60 hover:bg-white/5'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="truncate max-w-full">{t.label}</span>
                    {t.id === 'devices' && pendingRetryCount > 0 && (
                      <span className="absolute right-1.5 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-extrabold text-white animate-pulse">
                        {pendingRetryCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Scrollable Tab Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 pb-28">
              {/* TAB 1: LIVE STATS & QUICK CONTROLS */}
              {activeTab === 'stats' && (
                <>
                  {/* KPI Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
                      <p className="text-[11px] text-white/60">უნიკალური ტელეფონი</p>
                      <p className="mt-1 text-2xl font-extrabold text-sky-300">
                        {deviceList.length}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
                      <p className="text-[11px] text-white/60">სულ სკანი (ვიზიტი)</p>
                      <p className="mt-1 text-2xl font-extrabold text-[#ffe39c]">
                        {state.totalQrScans}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
                      <p className="text-[11px] text-white/60">გაცემული პრიზი</p>
                      <p className="mt-1 text-2xl font-extrabold text-emerald-300">
                        {totalClaimedAll}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
                      <p className="text-[11px] text-white/60">დარჩა მარაგში</p>
                      <p className="mt-1 text-2xl font-extrabold text-amber-300">
                        {totalRemainingAll} / {totalStockAll}
                      </p>
                    </div>
                  </div>

                  {/* Quick Remote Controls (Manage from Work!) */}
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#f0d18c]">
                      სწრაფი მართვა ტელეფონიდან
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        onClick={() =>
                          updateDraft((prev) => ({
                            ...prev,
                            giveawayPaused: !prev.giveawayPaused,
                          }))
                        }
                        className={`flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold border transition ${
                          draft.giveawayPaused
                            ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                            : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                        }`}
                      >
                        {draft.giveawayPaused ? (
                          <>
                            <PlayCircle className="h-4 w-4" />
                            <span>გათამაშება დაპაუზებულია (ჩართვა)</span>
                          </>
                        ) : (
                          <>
                            <PauseCircle className="h-4 w-4" />
                            <span>გათამაშება აქტიურია (დაპაუზება)</span>
                          </>
                        )}
                      </button>

                      <button
                        onClick={onToggleAdminTestMode}
                        className={`flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold border transition ${
                          adminTestMode
                            ? 'border-purple-400/60 bg-purple-500/25 text-purple-200'
                            : 'border-white/15 bg-white/5 text-white/80'
                        }`}
                      >
                        <Sparkles className="h-4 w-4" />
                        <span>
                          {adminTestMode ? 'ტესტ რეჟიმი ჩართულია' : 'ჩემი ტესტ რეჟიმი (ულიმიტო)'}
                        </span>
                      </button>

                      <button
                        onClick={onOpenPoster}
                        className="flex items-center justify-center gap-2 rounded-xl border border-[#f0d18c]/35 bg-[#f0d18c]/10 px-3.5 py-2.5 text-xs font-bold text-[#ffe39c]"
                      >
                        <Printer className="h-4 w-4" />
                        <span>დასაბეჭდი QR პოსტერი</span>
                      </button>

                      <button
                        onClick={onRestoreOrnaments}
                        className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-bold text-white/80"
                      >
                        <RotateCcw className="h-4 w-4" />
                        <span>გატეხილი ბურთების აღდგენა</span>
                      </button>
                    </div>

                    <button
                      onClick={() => {
                        setUnlocked(false);
                        setPinInput('');
                        onHideAdminOnThisDevice();
                      }}
                      className="w-full flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-[11px] font-semibold text-white/65 hover:text-white transition"
                    >
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>დამალე „ადმინი“ ღილაკი ამ ტელეფონზე</span>
                    </button>

                    {/* Preview Buttons */}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        onClick={() => onPreviewOutcome('win')}
                        className="rounded-lg bg-emerald-500/20 border border-emerald-400/35 px-3 py-1.5 text-[11px] font-semibold text-emerald-200"
                      >
                        🎉 მოგების ტესტი
                      </button>
                      <button
                        onClick={() => onPreviewOutcome('prank')}
                        className="rounded-lg bg-amber-500/20 border border-amber-400/35 px-3 py-1.5 text-[11px] font-semibold text-amber-200"
                      >
                        👀 პრანკის ტესტი
                      </button>
                      <button
                        onClick={() => onPreviewOutcome('loss3')}
                        className="rounded-lg bg-sky-500/20 border border-sky-400/35 px-3 py-1.5 text-[11px] font-semibold text-sky-200"
                      >
                        🎄 წაგების ტესტი
                      </button>
                    </div>
                  </div>

                  {/* Live Winners / Claims Log */}
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#f0d18c]">
                        <Trophy className="h-4 w-4" />
                        <span>გაცემული საჩუქრების ჟურნალი ({claimsList.length})</span>
                      </div>
                    </div>
                    {claimsList.length === 0 ? (
                      <p className="text-xs text-white/50 py-2">ჯერ არავის აუღია საჩუქარი.</p>
                    ) : (
                      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                        {claimsList.map((cl) => (
                          <div
                            key={cl.id}
                            className="flex items-center justify-between rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-xs"
                          >
                            <div>
                              <p className="font-bold text-emerald-300">
                                🎁 {cl.prizeName}
                                {cl.visitorName && (
                                  <span className="ml-1.5 text-[#ffe39c]">— 👤 {cl.visitorName}</span>
                                )}
                              </p>
                              <p className="text-[11px] text-white/55">
                                {cl.deviceModel || cl.userAgentShort} • {formatTime(cl.timestamp)}
                              </p>
                            </div>
                            <button
                              onClick={() => void onDeleteClaim(cl.id)}
                              title="გაუქმება და მარაგში დაბრუნება"
                              className="rounded-lg border border-red-400/30 bg-red-500/10 p-1.5 text-red-300 hover:bg-red-500/25"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* TAB 2: PRIZES MANAGER */}
              {activeTab === 'prizes' && (
                <>
                  {/* Add New Prize Form */}
                  <form
                    onSubmit={handleAddPrize}
                    className="rounded-2xl border border-[#f0d18c]/30 bg-[#f0d18c]/5 p-4 space-y-3"
                  >
                    <p className="text-xs font-bold text-[#ffe39c]">➕ ახალი პრიზის დამატება</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={newPrizeName}
                        onChange={(e) => setNewPrizeName(e.target.value)}
                        placeholder="პრიზის სახელი (მაგ: სნიკერსი)"
                        className="rounded-xl border border-white/15 bg-[#0a100e] px-3 py-2 text-xs text-white outline-none focus:border-[#f0d18c]"
                      />
                      <input
                        type="text"
                        value={newPrizeDesc}
                        onChange={(e) => setNewPrizeDesc(e.target.value)}
                        placeholder="მოკლე აღწერა (არასავალდებულო)"
                        className="rounded-xl border border-white/15 bg-[#0a100e] px-3 py-2 text-xs text-white outline-none focus:border-[#f0d18c]"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[10px] text-white/60">რაოდენობა</label>
                        <input
                          type="number"
                          min={1}
                          max={999}
                          value={newPrizeStock}
                          onChange={(e) => setNewPrizeStock(Number(e.target.value))}
                          className="mt-0.5 w-full rounded-xl border border-white/15 bg-[#0a100e] px-2.5 py-2 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-white/60">წონა (შანსი 1-100)</label>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={newPrizeWeight}
                          onChange={(e) => setNewPrizeWeight(Number(e.target.value))}
                          className="mt-0.5 w-full rounded-xl border border-white/15 bg-[#0a100e] px-2.5 py-2 text-xs text-white"
                        />
                      </div>
                      <div className="flex flex-col justify-end">
                        <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2.5 py-2 text-xs font-medium text-white hover:bg-white/15">
                          <Upload className="h-3.5 w-3.5" />
                          <span>{processingBg ? '...' : newPrizeImage ? 'ფოტო ✓' : 'ფოტო'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleNewPrizePhoto}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={!newPrizeName.trim() || processingBg}
                      className="w-full rounded-xl bg-[#f0d18c] py-2.5 text-xs font-bold text-[#141008] disabled:opacity-40"
                    >
                      დამატება სიაში (შემდეგ დააჭირე „შენახვას“)
                    </button>
                  </form>

                  {/* Existing Prizes List */}
                  <div className="space-y-2.5">
                    {draft.prizes.map((p) => {
                      const claimed = getPrizeClaimedCount(p, state.claims);
                      const remaining = getPrizeRemainingStock(p, state.claims);
                      const isActive = p.active !== false;
                      return (
                        <div
                          key={p.id}
                          className={`rounded-2xl border p-3.5 transition ${
                            isActive
                              ? 'border-white/12 bg-white/5'
                              : 'border-white/5 bg-white/[0.02] opacity-60'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <label className="relative h-12 w-12 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-white/15 bg-black/30 flex items-center justify-center">
                              <img
                                src={p.images[0]}
                                alt={p.name}
                                className="h-10 w-10 object-contain"
                              />
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handleReplacePrizePhoto(p.id, e)}
                                className="hidden"
                              />
                            </label>

                            <div className="min-w-0 flex-1">
                              <input
                                type="text"
                                value={p.name}
                                onChange={(e) =>
                                  updateDraft((prev) => ({
                                    ...prev,
                                    prizes: prev.prizes.map((x) =>
                                      x.id === p.id ? { ...x, name: e.target.value } : x
                                    ),
                                  }))
                                }
                                className="w-full bg-transparent text-sm font-bold text-white outline-none border-b border-transparent focus:border-[#f0d18c]/50"
                              />
                              <p className="text-[11px] text-white/60 mt-0.5">
                                დარჩა: <strong className="text-emerald-300">{remaining}</strong> /{' '}
                                {p.totalStock} • გაცემულია: {claimed}
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() =>
                                  updateDraft((prev) => ({
                                    ...prev,
                                    prizes: prev.prizes.map((x) =>
                                      x.id === p.id ? { ...x, active: !isActive } : x
                                    ),
                                  }))
                                }
                                title={isActive ? 'დამალვა' : 'გააქტიურება'}
                                className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-white/75"
                              >
                                {isActive ? (
                                  <Eye className="h-3.5 w-3.5" />
                                ) : (
                                  <EyeOff className="h-3.5 w-3.5" />
                                )}
                              </button>
                              <button
                                onClick={() =>
                                  void persistNow({
                                    ...draft,
                                    prizes: draft.prizes.filter((x) => x.id !== p.id),
                                  })
                                }
                                title="წაშლა"
                                className="rounded-lg border border-red-400/30 bg-red-500/10 p-1.5 text-red-300"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-xs">
                            <div className="flex items-center gap-2">
                              <span className="text-white/60">მარაგი:</span>
                              <button
                                onClick={() =>
                                  updateDraft((prev) => ({
                                    ...prev,
                                    prizes: prev.prizes.map((x) =>
                                      x.id === p.id
                                        ? { ...x, totalStock: Math.max(claimed, x.totalStock - 1) }
                                        : x
                                    ),
                                  }))
                                }
                                className="rounded-lg bg-white/10 p-1 hover:bg-white/20"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-6 text-center font-bold">{p.totalStock}</span>
                              <button
                                onClick={() =>
                                  updateDraft((prev) => ({
                                    ...prev,
                                    prizes: prev.prizes.map((x) =>
                                      x.id === p.id ? { ...x, totalStock: x.totalStock + 1 } : x
                                    ),
                                  }))
                                }
                                className="rounded-lg bg-white/10 p-1 hover:bg-white/20"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="text-white/60">წონა:</span>
                              <input
                                type="range"
                                min={1}
                                max={60}
                                value={p.weight || 15}
                                onChange={(e) =>
                                  updateDraft((prev) => ({
                                    ...prev,
                                    prizes: prev.prizes.map((x) =>
                                      x.id === p.id ? { ...x, weight: Number(e.target.value) } : x
                                    ),
                                  }))
                                }
                                className="w-24 accent-[#f0d18c]"
                              />
                              <span className="w-7 text-right font-semibold text-[#ffe39c]">
                                {p.weight || 15}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {/* TAB 3: WIN PROBABILITY, BLUFF TEXTS & SETTINGS */}
              {activeTab === 'odds' && (
                <>
                  {/* Win Probability & Attempts per Phone */}
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-4">
                    <div>
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span>🎲 მოგების შანსი</span>
                        <span className="text-lg text-[#ffe39c]">{draft.winProbability}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={draft.winProbability}
                        onChange={(e) =>
                          updateDraft((prev) => ({
                            ...prev,
                            winProbability: Number(e.target.value),
                          }))
                        }
                        className="mt-2 w-full accent-[#f0d18c]"
                      />
                      <div className="flex justify-between text-[10px] text-white/50">
                        <span>0% (მხოლოდ ბლეფი)</span>
                        <span>50%</span>
                        <span>100% (ყველა იგებს)</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-white/10 pt-3">
                      <div>
                        <p className="text-xs font-bold">📱 გახსნის ლიმიტი 1 ტელეფონზე</p>
                        <p className="text-[11px] text-white/55">სტანდარტულად 1 ცდა</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {[1, 2, 3].map((n) => (
                          <button
                            key={n}
                            onClick={() =>
                              updateDraft((prev) => ({ ...prev, defaultAllowedOpens: n }))
                            }
                            className={`h-8 w-8 rounded-lg text-xs font-bold ${
                              (draft.defaultAllowedOpens ?? 1) === n
                                ? 'bg-[#f0d18c] text-[#141008]'
                                : 'bg-white/10 text-white/75'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2 border-t border-white/10 pt-3">
                      <label className="text-xs font-bold text-[#ffe39c]">
                        ⚡ შემდეგი გახსნა 100% იგებს (ერთჯერადი)
                      </label>
                      <select
                        value={draft.nextGuaranteedPrizeId || ''}
                        onChange={(e) => {
                          const val = e.target.value || undefined;
                          void persistNow({ ...draft, nextGuaranteedPrizeId: val });
                        }}
                        className="w-full rounded-xl border border-[#f0d18c]/35 bg-[#0a100e] px-3 py-2 text-xs text-white outline-none focus:border-[#f0d18c]"
                      >
                        <option value="">🎲 ჩვეულებრივი რანდომი (გამორთული)</option>
                        {draft.prizes.map((p) => {
                          const rem = getPrizeRemainingStock(p, state.claims);
                          return (
                            <option key={p.id} value={p.id}>
                              🎯 {p.name} (მარაგში: {rem})
                            </option>
                          );
                        })}
                      </select>
                      <p className="text-[10px] text-white/55">
                        ვინც შემდეგ ყუთს გახსნის, 100% ამ პრიზს მოიგებს და მერე ავტომატურად გამოირთვება.
                      </p>
                    </div>

                    <div className="space-y-2 border-t border-white/10 pt-3">
                      <label className="text-xs font-bold text-[#ffe39c]">
                        📍 საჩუქრის ასაღები მისამართი / ტექსტი
                      </label>
                      <input
                        type="text"
                        value={draft.locationNote}
                        onChange={(e) =>
                          updateDraft((prev) => ({ ...prev, locationNote: e.target.value }))
                        }
                        className="w-full rounded-xl border border-white/15 bg-[#0a100e] px-3 py-2 text-xs text-white"
                      />
                    </div>
                  </div>

                  {/* Bluff / Joke Texts Manager */}
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-3">
                    <p className="text-xs font-bold text-[#ffe39c]">
                      😂 ბლეფ / ხუმრობის ტექსტები ({draft.bluffOutcomes.length}) — ავტომატური
                      როტაცია გამეორების გარეშე
                    </p>

                    <form onSubmit={handleAddBluff} className="space-y-2 rounded-xl bg-black/25 p-3">
                      <input
                        type="text"
                        value={bluffHeadline}
                        onChange={(e) => setBluffHeadline(e.target.value)}
                        placeholder="სათაური (მაგ: სიურპრიზი... 😅)"
                        className="w-full rounded-lg border border-white/15 bg-[#0a100e] px-3 py-2 text-xs text-white"
                      />
                      <textarea
                        rows={2}
                        value={bluffMessage}
                        onChange={(e) => setBluffMessage(e.target.value)}
                        placeholder="ძირითადი ტექსტი..."
                        className="w-full rounded-lg border border-white/15 bg-[#0a100e] px-3 py-2 text-xs text-white"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={bluffBtnText}
                          onChange={(e) => setBluffBtnText(e.target.value)}
                          placeholder="პრანკ ღილაკი (არასავალდებულო)"
                          className="rounded-lg border border-white/15 bg-[#0a100e] px-2.5 py-1.5 text-[11px] text-white"
                        />
                        <input
                          type="text"
                          value={bluffRevealText}
                          onChange={(e) => setBluffRevealText(e.target.value)}
                          placeholder="პრანკის პასუხი (არასავალდებულო)"
                          className="rounded-lg border border-white/15 bg-[#0a100e] px-2.5 py-1.5 text-[11px] text-white"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={!bluffMessage.trim()}
                        className="w-full rounded-lg bg-[#f0d18c]/90 py-2 text-xs font-bold text-[#141008] disabled:opacity-40"
                      >
                        + ბლეფ ტექსტის დამატება
                      </button>
                    </form>

                    <div className="space-y-2">
                      {draft.bluffOutcomes.map((b) => (
                        <div
                          key={b.id}
                          className="flex items-start justify-between gap-2 rounded-xl border border-white/10 bg-black/25 p-3 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-[#ffe39c]">{b.headline}</p>
                            <p className="mt-0.5 text-white/80">{b.message}</p>
                            {b.revealText && (
                              <p className="mt-1 text-[11px] text-amber-300/80">
                                პრანკ პასუხი: {b.revealText}
                              </p>
                            )}
                          </div>
                          <button
                            onClick={() =>
                              void persistNow({
                                ...draft,
                                bluffOutcomes: draft.bluffOutcomes.filter((x) => x.id !== b.id),
                              })
                            }
                            className="rounded-lg border border-red-400/30 bg-red-500/10 p-1.5 text-red-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Cloud URL Config */}
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-sky-300">
                      <Cloud className="h-4 w-4" />
                      <span>Firebase Realtime Database URL</span>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="url"
                        value={cloudUrlInput}
                        onChange={(e) => setCloudUrlInput(e.target.value)}
                        className="flex-1 rounded-xl border border-white/15 bg-[#0a100e] px-3 py-2 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setCloudDbUrl(cloudUrlInput);
                          void handleExplicitSave();
                        }}
                        className="rounded-xl bg-sky-500/25 border border-sky-400/40 px-3 text-xs font-bold text-sky-200"
                      >
                        შენახვა
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* TAB 4: DEVICES & SECURITY */}
              {activeTab === 'devices' && (
                <>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
                      <input
                        type="text"
                        value={deviceQuery}
                        onChange={(e) => setDeviceQuery(e.target.value)}
                        placeholder="ძებნა (iOS, Android, პრიზი...)"
                        className="w-full rounded-xl border border-white/15 bg-white/5 pl-9 pr-3 py-2 text-xs text-white outline-none focus:border-[#f0d18c]"
                      />
                    </div>
                    <button
                      onClick={() => void onClearAllDevices()}
                      className="rounded-xl border border-amber-400/35 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 whitespace-nowrap"
                    >
                      🔓 ყველას განბლოკვა
                    </button>
                  </div>

                  <div className="space-y-2">
                    {deviceList.map((dev) => {
                      const isMe = dev.deviceId === currentDeviceId;
                      const used = dev.opensUsed ?? (dev.hasOpenedGift ? 1 : 0);
                      const allowed = dev.allowedOpens ?? 1;
                      return (
                        <div
                          key={dev.deviceId}
                          className={`rounded-2xl border p-3 text-xs space-y-2.5 ${
                            dev.retryRequested
                              ? 'border-amber-400/60 bg-amber-500/10'
                              : 'border-white/10 bg-white/5'
                          }`}
                        >
                          {dev.retryRequested && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/40 bg-amber-400/15 px-3 py-2">
                              <div className="text-[11px]">
                                <span className="font-extrabold text-amber-200">
                                  🙏 ითხოვს +1 ცდას!
                                </span>
                                {dev.retryMessage && (
                                  <span className="ml-1.5 text-white font-semibold">
                                    „{dev.retryMessage}“
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() =>
                                    void onGrantExtraAttempts(dev.deviceId, 1, dev.fingerprint)
                                  }
                                  className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-extrabold text-[#06150d]"
                                >
                                  ✅ დაუშვი (+1)
                                </button>
                                <button
                                  onClick={() => void onRejectRetry(dev.deviceId)}
                                  className="rounded-lg border border-red-400/40 bg-red-500/20 px-2 py-1 text-[11px] font-bold text-red-200"
                                >
                                  ❌ უარი
                                </button>
                              </div>
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <span className="font-bold text-white">
                                {dev.visitorName ? `👤 ${dev.visitorName}` : `${dev.userAgentShort} • ${dev.deviceId.slice(0, 8)}`}
                                {isMe && (
                                  <span className="ml-1.5 rounded bg-[#f0d18c]/20 px-1.5 py-0.5 text-[10px] text-[#ffe39c]">
                                    ჩემი
                                  </span>
                                )}
                              </span>
                              <p className="text-[11px] text-sky-300/80 mt-0.5">
                                📱 {dev.deviceModel || `${dev.userAgentShort} (${dev.deviceId.slice(0, 8)})`}
                              </p>
                              <p className="text-[11px] text-white/55 mt-0.5">
                                სკანი: {dev.scanCount} • გახსნა: {used}/{allowed} •{' '}
                                {formatTime(dev.lastSeen)}
                              </p>
                              {dev.outcome && (
                                <p className="mt-1 text-[11px] font-medium text-emerald-300">
                                  შედეგი:{' '}
                                  {dev.outcome.type === 'win'
                                    ? `🎁 ${dev.outcome.prizeName} (${
                                        dev.outcome.claimStatus === 'claimed'
                                          ? 'აიღო'
                                          : dev.outcome.claimStatus === 'declined'
                                          ? 'უარი თქვა'
                                          : 'მოლოდინში'
                                      })`
                                    : `😂 ${dev.outcome.headline}`}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                onClick={() =>
                                  void onGrantExtraAttempts(dev.deviceId, 1, dev.fingerprint)
                                }
                                className="rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200"
                              >
                                +1 ცდა
                              </button>
                              <button
                                onClick={() =>
                                  void onUnlockDevice(dev.deviceId, dev.fingerprint)
                                }
                                title="სრული განბლოკვა"
                                className="rounded-lg border border-white/15 bg-white/10 p-1.5 text-white/80"
                              >
                                <Unlock className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Per-Device Guaranteed Prize Selector */}
                          <div className="flex items-center gap-2 border-t border-white/10 pt-2">
                            <span className="text-[10px] font-bold text-[#f0d18c] whitespace-nowrap">
                              🎯 პრიზის ჩაწერა:
                            </span>
                            <select
                              value={dev.forcedPrizeId || ''}
                              onChange={(e) =>
                                void onSetDeviceForcedPrize(dev.deviceId, e.target.value)
                              }
                              className="flex-1 rounded-lg border border-white/15 bg-[#0a100e] px-2 py-1 text-[11px] text-white outline-none focus:border-[#f0d18c]"
                            >
                              <option value="">🎲 ჩვეულებრივი რანდომი</option>
                              {draft.prizes.map((p) => {
                                const rem = getPrizeRemainingStock(p, state.claims);
                                return (
                                  <option key={p.id} value={p.id}>
                                    🎁 {p.name} (დარჩა: {rem})
                                  </option>
                                );
                              })}
                            </select>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Danger Zone: Full Factory Reset */}
                  <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-red-300">
                      <AlertTriangle className="h-4 w-4" />
                      <span>სრული გასუფთავება (ყველა მონაცემის თავიდან დაწყება)</span>
                    </div>
                    {!confirmResetAll ? (
                      <button
                        onClick={() => setConfirmResetAll(true)}
                        className="rounded-xl border border-red-400/40 bg-red-500/20 px-4 py-2 text-xs font-bold text-red-200"
                      >
                        ყველაფრის განულება
                      </button>
                    ) : (
                      <div className="flex gap-2">
                        <button
                          onClick={async () => {
                            await onResetAll();
                            setConfirmResetAll(false);
                            setIsDirty(false);
                          }}
                          className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white"
                        >
                          დიახ, სრულად გაასუფთავე!
                        </button>
                        <button
                          onClick={() => setConfirmResetAll(false)}
                          className="rounded-xl bg-white/10 px-4 py-2 text-xs text-white"
                        >
                          გაუქმება
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* STICKY EXPLICIT SAVE BAR AT THE BOTTOM (Always Visible!) */}
            <div className="border-t border-[#f0d18c]/25 bg-[#0b120f]/95 px-4 py-3 backdrop-blur-md">
              <div className="flex items-center justify-between gap-3">
                <div className="text-xs">
                  {saveFeedback === 'saved' ? (
                    <span className="flex items-center gap-1.5 font-bold text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" />
                      შენახულია ყველა ტელეფონისთვის!
                    </span>
                  ) : saveFeedback === 'error' ? (
                    <span className="font-bold text-red-300">
                      ❌ სერვერთან შენახვა ვერ მოხერხდა
                    </span>
                  ) : isDirty ? (
                    <span className="font-semibold text-amber-300">
                      ● გაქვს შეუნახავი ცვლილებები
                    </span>
                  ) : (
                    <span className="text-white/55">ყველა ცვლილება სინქრონიზებულია</span>
                  )}
                </div>

                <button
                  onClick={() => void handleExplicitSave()}
                  disabled={saving}
                  className={`flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold shadow-lg transition active:scale-95 ${
                    isDirty
                      ? 'bg-gradient-to-r from-emerald-400 to-emerald-500 text-[#07150e] shadow-emerald-500/30'
                      : 'bg-gradient-to-r from-[#e6c57a] to-[#c99b44] text-[#141008]'
                  }`}
                >
                  <Save className="h-4 w-4" />
                  <span>{saving ? 'ინახება...' : 'შენახვა სერვერზე'}</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
