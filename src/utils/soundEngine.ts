/**
 * Procedural Web Audio Foley & Festive Sound Engine (100% offline, zero external MP3s).
 * Synthesizes realistic tactile sounds:
 * - Pine branch rustle / "krkrk" crackle + subtle glass ornament jingle when shaking/touching the tree
 * - Wood fireplace crackle & pop when tapping the hearth
 * - Wrapping-paper crinkle when tapping a gift box
 * - Magical crystal chime chord when tapping the star topper or revealing a photo ornament
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const len = this.ctx.sampleRate * 1.5;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        // Slightly pink-weighted organic noise for realistic foliage & wood textures
        data[i] = (lastOut + 0.08 * white) / 1.08;
        lastOut = data[i];
        data[i] *= 2.4;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  /**
   * Realistic pine-branch rustling + woody "kr-kr-k" needle crackle + soft glass bauble clink!
   */
  public playTreeRustle(intensity = 1.0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Multi-burst pine needle rustle ("kr-kr-krk" organic brush sound)
    const bursts = [
      { delay: 0.0, dur: 0.22, freq: 2400, q: 1.4, gain: 0.28 * intensity },
      { delay: 0.09, dur: 0.28, freq: 3200, q: 1.8, gain: 0.22 * intensity },
      { delay: 0.2, dur: 0.34, freq: 1900, q: 1.2, gain: 0.16 * intensity },
    ];

    bursts.forEach((b) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(b.freq, now + b.delay);
      filter.frequency.exponentialRampToValueAtTime(b.freq * 0.65, now + b.delay + b.dur);
      filter.Q.value = b.q;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now + b.delay);
      gain.gain.exponentialRampToValueAtTime(b.gain, now + b.delay + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + b.delay + b.dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      src.start(now + b.delay, Math.random() * 0.5, b.dur + 0.04);
    });

    // 2. Crisp little twig "krk" micro-snaps
    for (let i = 0; i < 4; i++) {
      const t = now + 0.02 + i * 0.055 + Math.random() * 0.02;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520 + Math.random() * 480, t);
      osc.frequency.exponentialRampToValueAtTime(140, t + 0.032);
      g.gain.setValueAtTime(0.09 * intensity, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.04);
    }

    // 3. Delicate glass ornament jingle clink
    const jingleNotes = [2489, 3136, 3729];
    jingleNotes.forEach((freq, idx) => {
      const t = now + 0.06 + idx * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq + (Math.random() - 0.5) * 40, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.028 * intensity, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  /**
   * Warm wood-fire crackle & pop when tapping the fireplace.
   */
  public playFireCrackle() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Low warm whoosh
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(0.24, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
    src.connect(lp);
    lp.connect(g);
    g.connect(ctx.destination);
    src.start(now, Math.random() * 0.4, 0.55);

    // Sharp wood-ember pops
    for (let i = 0; i < 6; i++) {
      const t = now + Math.random() * 0.38;
      const pop = ctx.createOscillator();
      const pg = ctx.createGain();
      pop.type = 'sawtooth';
      pop.frequency.setValueAtTime(900 + Math.random() * 1400, t);
      pop.frequency.exponentialRampToValueAtTime(160, t + 0.018);
      pg.gain.setValueAtTime(0.075, t);
      pg.gain.exponentialRampToValueAtTime(0.0001, t + 0.02);
      pop.connect(pg);
      pg.connect(ctx.destination);
      pop.start(t);
      pop.stop(t + 0.025);
    }
  }

  /**
   * Crisp wrapping-paper crinkle when tapping a gift box.
   */
  public playGiftCrinkle() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(3400, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(0.18, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    src.connect(hp);
    hp.connect(g);
    g.connect(ctx.destination);
    src.start(now, Math.random() * 0.6, 0.24);
  }

  /**
   * Magical celesta harp chord when tapping the star topper or opening a photo bauble.
   */
  public playCrystalChime() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [1046.5, 1318.5, 1568.0, 2093.0];
    freqs.forEach((f, i) => {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.065, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.05);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 1.1);
    });
  }

  /**
   * Cute playful cat "Meow + Purr" when tapping the sleeping ginger cat by the fireplace!
   */
  public playCatMeow() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.42);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.09, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  /**
   * Festive firework pop + sparkling crackle trail for the 3D Fireworks Show!
   */
  public playFireworkBurst() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Deep boom pop
    const boom = ctx.createOscillator();
    const bg = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(160, now);
    boom.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    bg.gain.setValueAtTime(0.24, now);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    boom.connect(bg);
    bg.connect(ctx.destination);
    boom.start(now);
    boom.stop(now + 0.3);

    // Shimmering crackle shower
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(2800, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.exponentialRampToValueAtTime(0.22, now + 0.03);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
    src.connect(hp);
    hp.connect(ng);
    ng.connect(ctx.destination);
    src.start(now, Math.random() * 0.4, 0.7);
  }
}

export const soundEngine = new SoundEngine();
