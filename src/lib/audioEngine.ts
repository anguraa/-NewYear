// Holiday Audio Engine:
// - Real Christmas Music MP3 (Brenda Lee - Rockin' Around The Christmas Tree) with smooth fade & loop
// - Real Train Chugging MP3 at subtle, organic low volume so it blends warmly
// - Web Audio API fallback + interactive SFX (glass clink, shatter, gift rattle, win fanfare, spin whoosh)

const HOLIDAY_MUSIC_SRC = './assets/sound/holiday-music.mp3';
const TRAIN_CHUG_SRC = './assets/sound/train-chug.mp3';

class HolidayAudioEngine {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private trainGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private musicAudio: HTMLAudioElement | null = null;
  private musicFadeTimer: number | null = null;

  // Seamless gapless crossfade Web Audio looper for train-chug.mp3
  private trainBuffer: AudioBuffer | null = null;
  private trainLoadingPromise: Promise<AudioBuffer | null> | null = null;
  private trainTrimStart = 0;
  private trainTrimEnd = 0;
  private trainNextStartTime = 0;
  private trainSchedulerTimer: number | null = null;
  private activeTrainSources = new Set<AudioBufferSourceNode>();

  private musicTimer: number | null = null;
  private trainTimer: number | null = null;
  private musicStep = 0;
  private trainStep = 0;

  public musicEnabled = false;
  public trainEnabled = false;
  public musicVolume = 0.34;
  // Subtle, organic low train volume as requested
  public trainVolume = 0.11;
  private userDisabledMusic = false;
  private userDisabledTrain = false;
  private autoStarted = false;
  private suspendedByVideo = false;
  private wasMusicBeforeVideo = false;
  private wasTrainBeforeVideo = false;
  private listeners = new Set<() => void>();

  public subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  private ensureAudioElements() {
    if (!this.musicAudio && typeof Audio !== 'undefined') {
      const a = new Audio(HOLIDAY_MUSIC_SRC);
      a.loop = true;
      a.preload = 'auto';
      a.volume = 0;
      this.musicAudio = a;
    }
  }

  private fadeAudio(
    el: HTMLAudioElement,
    targetVol: number,
    onDone?: () => void
  ) {
    if (this.musicFadeTimer) window.clearInterval(this.musicFadeTimer);
    const startVol = el.volume;
    const steps = 16;
    let step = 0;
    const timer = window.setInterval(() => {
      step++;
      const ratio = step / steps;
      el.volume = Math.max(0, Math.min(1, startVol + (targetVol - startVol) * ratio));
      if (step >= steps) {
        window.clearInterval(timer);
        this.musicFadeTimer = null;
        onDone?.();
      }
    }, 35);
    this.musicFadeTimer = timer;
  }

  /**
   * Loads train-chug.mp3 into a Web Audio AudioBuffer and trims leading/trailing silence
   * so overlapping crossfades play seamlessly with ZERO pause/gap!
   */
  private async loadTrainBuffer(): Promise<AudioBuffer | null> {
    if (this.trainBuffer) return this.trainBuffer;
    if (this.trainLoadingPromise) return this.trainLoadingPromise;

    this.trainLoadingPromise = (async () => {
      try {
        const ctx = this.ensureContext();
        const res = await fetch(TRAIN_CHUG_SRC);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arr);

        // Trim leading & trailing silence so the loop never has an audible pause
        const ch = decoded.getChannelData(0);
        const threshold = 0.015;
        let firstIdx = 0;
        let lastIdx = ch.length - 1;
        while (firstIdx < ch.length && Math.abs(ch[firstIdx]) < threshold) firstIdx++;
        while (lastIdx > firstIdx && Math.abs(ch[lastIdx]) < threshold) lastIdx--;

        const startSec = Math.max(0, firstIdx / decoded.sampleRate);
        const endSec = Math.min(decoded.duration, (lastIdx + 1) / decoded.sampleRate);
        this.trainTrimStart = startSec;
        this.trainTrimEnd = endSec - startSec > 2.5 ? endSec : decoded.duration;
        this.trainBuffer = decoded;
        return decoded;
      } catch {
        return null;
      }
    })();

    return this.trainLoadingPromise;
  }

  private scheduleSeamlessTrainChunk(buf: AudioBuffer) {
    if (!this.ctx || !this.trainGain || !this.trainEnabled || this.suspendedByVideo) return;
    const ctx = this.ctx;
    const segDur = Math.max(1.5, this.trainTrimEnd - this.trainTrimStart);
    const crossfade = Math.min(1.4, segDur * 0.25);

    const startTime = Math.max(ctx.currentTime + 0.05, this.trainNextStartTime);
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(1.0, startTime + crossfade);
    env.gain.setValueAtTime(1.0, startTime + segDur - crossfade);
    env.gain.linearRampToValueAtTime(0.0001, startTime + segDur);

    src.connect(env);
    env.connect(this.trainGain);
    src.start(startTime, this.trainTrimStart, segDur);

    this.activeTrainSources.add(src);
    src.onended = () => {
      this.activeTrainSources.delete(src);
      src.disconnect();
      env.disconnect();
    };

    // Next overlapping deck starts exactly `crossfade` seconds before this one ends!
    this.trainNextStartTime = startTime + segDur - crossfade;
  }

  private startSeamlessTrain() {
    this.stopSeamlessTrain();
    const ctx = this.ensureContext();
    if (this.trainGain) {
      this.trainGain.gain.setTargetAtTime(this.trainVolume, ctx.currentTime, 0.08);
    }

    this.loadTrainBuffer().then((buf) => {
      if (!this.trainEnabled || this.suspendedByVideo) return;
      if (!buf || !this.ctx) {
        this.startTrainLoop();
        return;
      }
      this.trainNextStartTime = this.ctx.currentTime + 0.05;
      this.scheduleSeamlessTrainChunk(buf);
      this.trainSchedulerTimer = window.setInterval(() => {
        if (!this.ctx || !this.trainBuffer || !this.trainEnabled || this.suspendedByVideo) return;
        // Keep the next overlapping chunk queued ~2 seconds ahead
        if (this.ctx.currentTime + 2.2 >= this.trainNextStartTime) {
          this.scheduleSeamlessTrainChunk(this.trainBuffer);
        }
      }, 450);
    });
  }

  private stopSeamlessTrain() {
    if (this.trainSchedulerTimer) {
      window.clearInterval(this.trainSchedulerTimer);
      this.trainSchedulerTimer = null;
    }
    this.activeTrainSources.forEach((src) => {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    });
    this.activeTrainSources.clear();
    if (this.trainTimer) {
      window.clearInterval(this.trainTimer);
      this.trainTimer = null;
    }
  }

  /**
   * Immediately silences ALL background sounds (Christmas music + train) when a room video plays.
   */
  public suspendForVideo() {
    if (this.suspendedByVideo) return;
    this.suspendedByVideo = true;
    this.wasMusicBeforeVideo = this.musicEnabled;
    this.wasTrainBeforeVideo = this.trainEnabled;

    if (this.musicAudio) {
      if (this.musicFadeTimer) window.clearInterval(this.musicFadeTimer);
      this.musicAudio.volume = 0;
      this.musicAudio.pause();
    }
    if (this.musicTimer) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.stopSeamlessTrain();
  }

  /**
   * Restores background music & train smoothly after the room video is closed.
   */
  public resumeAfterVideo() {
    if (!this.suspendedByVideo) return;
    this.suspendedByVideo = false;
    if (this.wasMusicBeforeVideo && this.musicEnabled) {
      this.toggleMusic(true, true);
    }
    if (this.wasTrainBeforeVideo && this.trainEnabled) {
      this.startSeamlessTrain();
    }
  }

  /**
   * Call on first user gesture to organically start holiday music + soft seamless train chug
   * unless the user has already toggled them manually.
   */
  public tryAutoStartAmbience() {
    if (this.autoStarted || this.suspendedByVideo) return;
    this.autoStarted = true;
    if (!this.userDisabledMusic && !this.musicEnabled) {
      this.toggleMusic(true, true);
    }
    if (!this.userDisabledTrain && !this.trainEnabled) {
      this.toggleTrain(true, true);
    }
  }

  private ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume;
      this.musicGain.connect(this.ctx.destination);

      this.trainGain = this.ctx.createGain();
      this.trainGain.gain.value = this.trainVolume;
      this.trainGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.45;
      this.sfxGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMusicVolume(v: number) {
    this.musicVolume = Math.max(0, Math.min(1, v));
    if (this.musicAudio && this.musicEnabled && !this.suspendedByVideo) {
      this.musicAudio.volume = this.musicVolume;
    }
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.05);
    }
  }

  public setTrainVolume(v: number) {
    this.trainVolume = Math.max(0, Math.min(1, v));
    if (this.trainGain && this.ctx) {
      this.trainGain.gain.setTargetAtTime(this.trainVolume, this.ctx.currentTime, 0.05);
    }
  }

  public toggleMusic(enable?: boolean, isAuto = false) {
    const next = enable ?? !this.musicEnabled;
    if (!isAuto && !next) this.userDisabledMusic = true;
    if (!isAuto && next) this.userDisabledMusic = false;
    this.musicEnabled = next;
    this.ensureAudioElements();

    if (next && !this.suspendedByVideo) {
      if (this.musicAudio) {
        this.musicAudio.volume = 0;
        this.musicAudio
          .play()
          .then(() => {
            if (this.musicAudio && this.musicEnabled && !this.suspendedByVideo) {
              this.fadeAudio(this.musicAudio, this.musicVolume);
            }
          })
          .catch(() => {
            this.ensureContext();
            this.startMusicLoop();
          });
      } else {
        this.ensureContext();
        this.startMusicLoop();
      }
    } else {
      if (this.musicAudio) {
        this.fadeAudio(this.musicAudio, 0, () => {
          this.musicAudio?.pause();
        });
      }
      if (this.musicTimer) {
        window.clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    }
    this.notify();
    return this.musicEnabled;
  }

  public toggleTrain(enable?: boolean, isAuto = false) {
    const next = enable ?? !this.trainEnabled;
    if (!isAuto && !next) this.userDisabledTrain = true;
    if (!isAuto && next) this.userDisabledTrain = false;
    this.trainEnabled = next;

    if (next && !this.suspendedByVideo) {
      this.startSeamlessTrain();
    } else {
      this.stopSeamlessTrain();
    }
    this.notify();
    return this.trainEnabled;
  }

  private startMusicLoop() {
    if (this.musicTimer) return;
    // Gentle festive music-box melody (Jingle Bells / Winter chime motif in C major)
    const melody = [
      659.25, 659.25, 659.25, 0,
      659.25, 659.25, 659.25, 0,
      659.25, 783.99, 523.25, 587.33,
      659.25, 0, 0, 0,
      698.46, 698.46, 698.46, 698.46,
      698.46, 659.25, 659.25, 659.25,
      659.25, 587.33, 587.33, 659.25,
      587.33, 0, 783.99, 0,
    ];
    const bass = [261.63, 196.0, 220.0, 174.61];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || !this.musicEnabled) return;
      const now = this.ctx.currentTime;
      const freq = melody[this.musicStep % melody.length];

      if (freq > 0) {
        const osc = this.ctx.createOscillator();
        const overtone = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(freq * 2, now);

        env.gain.setValueAtTime(0.001, now);
        env.gain.exponentialRampToValueAtTime(0.28, now + 0.015);
        env.gain.exponentialRampToValueAtTime(0.0008, now + 0.55);

        const overGain = this.ctx.createGain();
        overGain.gain.value = 0.14;

        osc.connect(env);
        overtone.connect(overGain);
        overGain.connect(env);
        env.connect(this.musicGain);

        osc.start(now);
        overtone.start(now);
        osc.stop(now + 0.58);
        overtone.stop(now + 0.58);
      }

      if (this.musicStep % 4 === 0) {
        const bFreq = bass[Math.floor(this.musicStep / 4) % bass.length];
        const bOsc = this.ctx.createOscillator();
        const bEnv = this.ctx.createGain();
        bOsc.type = 'sine';
        bOsc.frequency.setValueAtTime(bFreq, now);
        bEnv.gain.setValueAtTime(0.001, now);
        bEnv.gain.exponentialRampToValueAtTime(0.14, now + 0.04);
        bEnv.gain.exponentialRampToValueAtTime(0.0008, now + 0.85);
        bOsc.connect(bEnv);
        bEnv.connect(this.musicGain);
        bOsc.start(now);
        bOsc.stop(now + 0.9);
      }

      this.musicStep++;
    }, 310);
  }

  private startTrainLoop() {
    if (this.trainTimer) return;
    // Rhythmic toy train chug-chug + rail clack + periodic gentle whistle
    this.trainTimer = window.setInterval(() => {
      if (!this.ctx || !this.trainGain || !this.trainEnabled) return;
      const now = this.ctx.currentTime;

      // White noise burst filtered for steam chug
      const bufSize = Math.floor(this.ctx.sampleRate * 0.085);
      const buffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.45));
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      const accent = this.trainStep % 4 === 0 ? 1.35 : 0.85;
      filter.frequency.setValueAtTime(this.trainStep % 2 === 0 ? 780 : 620, now);
      filter.Q.value = 1.6;

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.24 * accent, now + 0.015);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

      noise.connect(filter);
      filter.connect(env);
      env.connect(this.trainGain);
      noise.start(now);

      // Periodic warm wooden train whistle every ~24 steps
      if (this.trainStep > 0 && this.trainStep % 26 === 0) {
        this.playTrainWhistle();
      }
      this.trainStep++;
    }, 220);
  }

  public playTrainWhistle() {
    if (!this.ctx || !this.trainGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25].forEach((f) => {
      const osc = this.ctx!.createOscillator();
      const env = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * 1.03, now + 0.14);
      osc.frequency.linearRampToValueAtTime(f * 0.98, now + 0.42);
      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.16, now + 0.05);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(env);
      env.connect(this.trainGain!);
      osc.start(now);
      osc.stop(now + 0.48);
    });
  }

  public playClink() {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2100 + Math.random() * 400, now);
    env.gain.setValueAtTime(0.22, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(env);
    env.connect(this.sfxGain!);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playGlassShatter() {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    // High crystalline shards + noise burst
    const freqs = [2450, 3120, 3890, 4600, 5200];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.025;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.65, t + 0.22);
      env.gain.setValueAtTime(0.18, t);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }

  public playGiftShake(step: number) {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;

    // 1) Tactile low-frequency wooden/sub-bass thump (feels physical on iPhone & Android speakers!)
    const sub = ctx.createOscillator();
    const subEnv = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(105 + step * 10, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.13);
    subEnv.gain.setValueAtTime(0.55, now);
    subEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    sub.connect(subEnv);
    subEnv.connect(this.sfxGain!);
    sub.start(now);
    sub.stop(now + 0.16);

    // 2) Rising festive sparkle knock
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280 + step * 95, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.11);
    env.gain.setValueAtTime(0.28, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(env);
    env.connect(this.sfxGain!);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playWinFanfare() {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      const t = now + i * 0.09;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(0.32, t + 0.02);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.7);
    });
  }

  public playPrankChime() {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    [440, 392, 349.23].forEach((f, i) => {
      const t = now + i * 0.11;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      env.gain.setValueAtTime(0.22, t);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playRouletteTick(pitch = 1) {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.032);
    env.gain.setValueAtTime(0.18, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    osc.connect(env);
    env.connect(this.sfxGain!);
    osc.start(now);
    osc.stop(now + 0.042);
  }

  public playTreeSpinWhoosh() {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
    notes.forEach((f, i) => {
      const t = now + i * 0.07;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      env.gain.setValueAtTime(0.16, t);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }
}

export const audioEngine = new HolidayAudioEngine();
