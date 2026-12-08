export type TrackId = 'lofi-rhodes' | 'rain-ambient' | 'synth-focus' | 'arena-pulse';
export type MusicScene = 'idle' | 'study' | 'boss' | 'victory';
export type SfxType = 'click' | 'flip' | 'correct' | 'wrong' | 'tick' | 'victory';

const MUTE_KEY = 'cognistudy_v2_sound_muted';
const TRACK_PREF_KEY = 'cognistudy_v2_track_pref';
const VOL_KEY = 'cognistudy_v2_music_vol';

export interface TrackMeta {
  id: TrackId;
  name: string;
  shortName: string;
  bpm: number;
  vibe: string;
}

export const MOTIVATION_TRACKS: TrackMeta[] = [
  {
    id: 'lofi-rhodes',
    name: 'Midnight Lo-Fi Rhodes',
    shortName: 'Lo-Fi Rhodes',
    bpm: 76,
    vibe: 'Warm jazz chords & soft vinyl pulse',
  },
  {
    id: 'rain-ambient',
    name: 'Cozy Rain & Pad',
    shortName: 'Rain & Pad',
    bpm: 64,
    vibe: 'Soft stereo rain + breathing synth pad',
  },
  {
    id: 'synth-focus',
    name: 'Aurora Synth Focus',
    shortName: 'Aurora Synth',
    bpm: 100,
    vibe: 'Warm analog plucks for deep flow',
  },
  {
    id: 'arena-pulse',
    name: 'Neon Arena Pulse',
    shortName: 'Arena Pulse',
    bpm: 122,
    vibe: 'Clean punchy energy for bosses & 1v1',
  },
];

// Frequency helpers for rich chord progressions
const NOTE = {
  C2: 65.41, D2: 73.42, E2: 82.41, F2: 87.31, G2: 98.0, A2: 110.0, Bb2: 116.54,
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, Bb3: 233.08, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, Bb4: 466.16, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0,
};

function createReverbImpulse(ctx: AudioContext, seconds = 1.7, decay = 2.6): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const n = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      // Warm gentle rolloff on reverb tail
      lp = lp * 0.55 + n * 0.45;
      data[i] = lp;
    }
  }
  return impulse;
}

class StudyMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private delaySend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;

  private schedulerId: number | null = null;
  private victoryTimeoutId: number | null = null;
  private nextStepTime = 0;
  private step = 0; // 0..63 (4 bars of 16ths)
  private playing = false;
  private manualPlaying = false;

  private trackId: TrackId = 'lofi-rhodes';
  private trackPreference: 'auto' | TrackId = 'auto';
  private scene: MusicScene = 'idle';
  private volume = 0.34;
  private ducked = false;
  private muted = false;
  private unlockAttached = false;
  private listeners = new Set<() => void>();

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === 'true';
      const savedPref = localStorage.getItem(TRACK_PREF_KEY);
      if (savedPref === 'auto' || MOTIVATION_TRACKS.some((t) => t.id === savedPref)) {
        this.trackPreference = savedPref as 'auto' | TrackId;
        if (savedPref !== 'auto') this.trackId = savedPref as TrackId;
      }
      const savedVol = Number(localStorage.getItem(VOL_KEY));
      if (!Number.isNaN(savedVol) && savedVol >= 0.05 && savedVol <= 1) {
        this.volume = savedVol;
      }
    } catch {
      // ignore storage errors
    }
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public getScene(): MusicScene {
    return this.scene;
  }

  public getTrack(): TrackId {
    return this.trackId;
  }

  public getTrackPreference(): 'auto' | TrackId {
    return this.trackPreference;
  }

  public getVolume(): number {
    return this.volume;
  }

  public setMuted(nextMuted: boolean): void {
    this.muted = nextMuted;
    try {
      localStorage.setItem(MUTE_KEY, String(nextMuted));
    } catch {
      // ignore storage errors
    }
    if (nextMuted) {
      this.manualPlaying = false;
      this.stopLoop();
    } else if (this.scene !== 'idle' || this.trackPreference !== 'auto') {
      const targetTrack = this.resolveTrackForScene(this.scene);
      this.start(targetTrack);
    }
    this.notify();
  }

  public togglePlayer(): void {
    if (this.muted) {
      this.muted = false;
      try {
        localStorage.setItem(MUTE_KEY, 'false');
      } catch {
        // ignore
      }
    }
    if (this.playing) {
      this.manualPlaying = false;
      this.stopLoop();
    } else {
      this.manualPlaying = true;
      this.start(this.resolveTrackForScene(this.scene));
    }
    this.notify();
  }

  public setTrackPreference(pref: 'auto' | TrackId): void {
    this.trackPreference = pref;
    try {
      localStorage.setItem(TRACK_PREF_KEY, pref);
    } catch {
      // ignore
    }
    if (pref !== 'auto') {
      this.trackId = pref;
      if (!this.muted && (this.playing || this.manualPlaying || this.scene !== 'idle')) {
        this.start(pref);
      }
    } else if (!this.muted && this.scene !== 'idle') {
      this.start(this.resolveTrackForScene(this.scene));
    }
    this.notify();
  }

  public cycleTrack(): void {
    const order: TrackId[] = MOTIVATION_TRACKS.map((t) => t.id);
    const idx = order.indexOf(this.trackId);
    const next = order[(idx + 1) % order.length];
    this.setTrackPreference(next);
    if (!this.playing && !this.muted) {
      this.manualPlaying = true;
      this.start(next);
      this.notify();
    }
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0.05, Math.min(1, vol));
    try {
      localStorage.setItem(VOL_KEY, String(this.volume));
    } catch {
      // ignore
    }
    this.applyGain();
    this.notify();
  }

  public setDucked(ducked: boolean): void {
    this.ducked = ducked;
    this.applyGain();
  }

  private applyGain(): void {
    if (this.musicBus && this.ctx) {
      const target = this.ducked ? Math.min(this.volume, 0.08) : this.volume;
      this.musicBus.gain.setTargetAtTime(target, this.ctx.currentTime, 0.09);
    }
  }

  private resolveTrackForScene(scene: MusicScene): TrackId {
    if (this.trackPreference !== 'auto') return this.trackPreference;
    if (scene === 'boss') return 'arena-pulse';
    if (scene === 'victory') return 'synth-focus';
    if (scene === 'study') return 'lofi-rhodes';
    return this.trackId;
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Compressor -> Destination (warm, balanced, zero clipping)
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 3.2;
      comp.attack.value = 0.015;
      comp.release.value = 0.2;

      const master = ctx.createGain();
      master.gain.value = 0.92;
      master.connect(comp);
      comp.connect(ctx.destination);
      this.masterGain = master;

      // Music bus (volume + ducking controlled here so SFX stay crisp)
      const bus = ctx.createGain();
      bus.gain.value = this.ducked ? Math.min(this.volume, 0.08) : this.volume;
      bus.connect(master);
      this.musicBus = bus;

      // Warm Stereo Room Reverb
      const convolver = ctx.createConvolver();
      convolver.buffer = createReverbImpulse(ctx, 1.8, 2.7);
      const revReturn = ctx.createGain();
      revReturn.gain.value = 0.32;
      convolver.connect(revReturn);
      revReturn.connect(bus);
      this.reverbSend = convolver as unknown as GainNode;

      // Warm Filtered Dotted-8th Delay
      const delay = ctx.createDelay(1.0);
      delay.delayTime.value = 0.34;
      const delayFilter = ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 1500;
      const delayFeedback = ctx.createGain();
      delayFeedback.gain.value = 0.24;
      const delayReturn = ctx.createGain();
      delayReturn.gain.value = 0.22;
      delay.connect(delayFilter);
      delayFilter.connect(delayFeedback);
      delayFeedback.connect(delay);
      delayFilter.connect(delayReturn);
      delayReturn.connect(bus);
      this.delaySend = delay as unknown as GainNode;

      // Shared pink-ish soft noise buffer
      const bufSize = ctx.sampleRate * 2.5;
      const buf = ctx.createBuffer(2, bufSize, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const out = buf.getChannelData(ch);
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < bufSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99765 * b0 + white * 0.099046;
          b1 = 0.963 * b1 + white * 0.2965164;
          b2 = 0.57 * b2 + white * 1.0526913;
          out[i] = (b0 + b1 + b2 + white * 0.1848) * 0.11;
        }
      }
      this.noiseBuffer = buf;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private attachGestureUnlock(): void {
    if (this.unlockAttached || typeof window === 'undefined') return;
    this.unlockAttached = true;
    const unlock = () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      this.unlockAttached = false;
      if (!this.muted && (this.scene !== 'idle' || this.manualPlaying)) {
        const ctx = this.ensureContext();
        const resumePlay = () => {
          if (!this.muted && !this.playing) {
            this.start(this.resolveTrackForScene(this.scene));
          }
        };
        if (ctx.state === 'running') resumePlay();
        else void ctx.resume().then(resumePlay);
      }
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
  }

  public setTrack(id: TrackId): void {
    this.setTrackPreference(id);
  }

  public playScene(nextScene: MusicScene): void {
    this.scene = nextScene;
    if (this.victoryTimeoutId !== null) {
      window.clearTimeout(this.victoryTimeoutId);
      this.victoryTimeoutId = null;
    }

    // Respect manual playback on idle screens if user clicked Play in sidebar
    if (nextScene === 'idle') {
      if (!this.manualPlaying) {
        this.stopLoop();
      }
      this.notify();
      return;
    }

    if (this.muted) {
      this.stopLoop();
      this.notify();
      return;
    }

    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      this.attachGestureUnlock();
    }

    const targetTrack = this.resolveTrackForScene(nextScene);
    if (nextScene === 'victory') {
      this.playSfx('victory');
      if (!this.playing || this.trackId !== targetTrack) {
        this.start(targetTrack);
      }
      this.victoryTimeoutId = window.setTimeout(() => {
        if (this.scene === 'victory' && !this.manualPlaying) {
          this.stopLoop();
          this.notify();
        }
      }, 9000);
    } else if (!this.playing || this.trackId !== targetTrack) {
      this.start(targetTrack);
    }
    this.notify();
  }

  public start(id?: TrackId): void {
    if (id) this.trackId = id;
    this.stopLoop();
    const ctx = this.ensureContext();
    this.playing = true;
    this.step = 0;
    this.nextStepTime = ctx.currentTime + 0.05;

    if (this.trackId === 'rain-ambient') {
      this.startRainBed(ctx);
    }

    const meta = MOTIVATION_TRACKS.find((t) => t.id === this.trackId) || MOTIVATION_TRACKS[0];
    const stepDurSec = 60 / meta.bpm / 4; // 16th note duration in seconds

    const scheduleAhead = () => {
      if (!this.playing || !this.ctx) return;
      while (this.nextStepTime < this.ctx.currentTime + 0.14) {
        this.scheduleStep(this.ctx, this.step, this.nextStepTime);
        this.nextStepTime += stepDurSec;
        this.step = (this.step + 1) % 64;
      }
    };

    scheduleAhead();
    this.schedulerId = window.setInterval(scheduleAhead, 28);
    this.notify();
  }

  private startRainBed(ctx: AudioContext): void {
    if (!this.noiseBuffer || !this.musicBus) return;
    this.stopRainBed();

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1150;
    band.Q.value = 0.55;

    const warmLp = ctx.createBiquadFilter();
    warmLp.type = 'lowpass';
    warmLp.frequency.value = 2600;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.24, ctx.currentTime + 1.2);

    src.connect(band);
    band.connect(warmLp);
    warmLp.connect(g);
    g.connect(this.musicBus);
    src.start(ctx.currentTime);

    this.rainSource = src;
    this.rainGain = g;
  }

  private stopRainBed(): void {
    if (this.rainSource) {
      try {
        this.rainSource.stop();
        this.rainSource.disconnect();
      } catch {
        // ignore
      }
      this.rainSource = null;
    }
    if (this.rainGain) {
      this.rainGain.disconnect();
      this.rainGain = null;
    }
  }

  private stopLoop(): void {
    this.playing = false;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    this.stopRainBed();
  }

  public stop(): void {
    this.scene = 'idle';
    this.manualPlaying = false;
    if (this.victoryTimeoutId !== null) {
      window.clearTimeout(this.victoryTimeoutId);
      this.victoryTimeoutId = null;
    }
    this.stopLoop();
    this.notify();
  }

  // Crisp, studio-grade UI micro sound effects
  public playSfx(type: SfxType): void {
    if (this.muted || typeof window === 'undefined') return;
    try {
      const ctx = this.ensureContext();
      if (ctx.state === 'suspended' || !this.masterGain) return;
      const now = ctx.currentTime;

      if (type === 'click') {
        this.playSfxTone(ctx, now, 540, 0.045, 0.04, 'sine');
      } else if (type === 'flip') {
        this.playSfxTone(ctx, now, 360, 0.07, 0.045, 'triangle', 520);
      } else if (type === 'tick') {
        this.playSfxTone(ctx, now, 880, 0.04, 0.055, 'triangle');
      } else if (type === 'correct') {
        this.playSfxTone(ctx, now, NOTE.E5, 0.14, 0.09, 'triangle');
        this.playSfxTone(ctx, now + 0.075, NOTE.A5, 0.24, 0.1, 'sine');
      } else if (type === 'wrong') {
        this.playSfxTone(ctx, now, 195, 0.16, 0.09, 'triangle', 145);
      } else if (type === 'victory') {
        [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.B4 * 2, NOTE.C5 * 2].forEach((freq, idx) => {
          this.playSfxTone(ctx, now + idx * 0.075, freq, 0.35, 0.095, 'triangle');
        });
      }
    } catch {
      // ignore if audio context blocked
    }
  }

  private playSfxTone(
    ctx: AudioContext,
    now: number,
    freq: number,
    duration: number,
    gainAmt: number,
    type: OscillatorType,
    endFreq?: number
  ): void {
    if (!this.masterGain) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gainAmt, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  // 4-bar (64-step) musical scheduler
  private scheduleStep(ctx: AudioContext, step: number, now: number): void {
    if (!this.musicBus) return;
    const bar = Math.floor(step / 16); // 0..3
    const beatStep = step % 16;

    if (this.trackId === 'lofi-rhodes') {
      // Soft muted boom-bap groove
      if (beatStep === 0 || beatStep === 10 || (bar === 3 && beatStep === 14)) {
        this.playSoftKick(ctx, now, 78, 0.42);
      }
      if (beatStep === 4 || beatStep === 12) {
        this.playBrushSnare(ctx, now, 0.12);
      }
      if (beatStep % 2 === 0) {
        this.playSoftHat(ctx, now, beatStep % 4 === 2 ? 0.045 : 0.022);
      }

      // Warm Fmaj9 -> Em7 -> Dm9 -> Cmaj9 Rhodes Chords
      const chords: number[][] = [
        [NOTE.F3, NOTE.A3, NOTE.C4, NOTE.E4, NOTE.G4],
        [NOTE.E3, NOTE.G3, NOTE.B3, NOTE.D4, NOTE.G4],
        [NOTE.D3, NOTE.F3, NOTE.A3, NOTE.C4, NOTE.E4],
        [NOTE.C3, NOTE.E3, NOTE.G3, NOTE.B3, NOTE.D4],
      ];
      const basses = [NOTE.F2, NOTE.E2, NOTE.D2, NOTE.C2];

      if (beatStep === 0 || beatStep === 10) {
        this.playWarmBass(ctx, now, basses[bar], beatStep === 0 ? 1.5 : 0.65, 0.24);
      }
      if (beatStep === 0) {
        chords[bar].forEach((f, idx) => {
          this.playRhodesKey(ctx, now + idx * 0.018, f, 2.2, 0.075);
        });
      }
      // Subtle pentatonic Rhodes upper sparkle on off-beats
      const sparkles = [0, 0, NOTE.A4, 0, 0, NOTE.G4, 0, NOTE.E5, 0, 0, NOTE.D5, 0, 0, NOTE.C5, 0, NOTE.G4];
      const melodyFreq = sparkles[(beatStep + bar * 3) % 16];
      if (melodyFreq > 0 && (bar % 2 === 0 || beatStep > 6)) {
        this.playRhodesKey(ctx, now, melodyFreq, 0.65, 0.05, true);
      }
    } else if (this.trackId === 'rain-ambient') {
      // Pure soothing harmonic pads with zero drums
      const pads: number[][] = [
        [NOTE.C3, NOTE.G3, NOTE.D4, NOTE.E4, NOTE.B4],
        [NOTE.A2, NOTE.E3, NOTE.B3, NOTE.C4, NOTE.G4],
        [NOTE.F2, NOTE.C3, NOTE.G3, NOTE.A3, NOTE.E4],
        [NOTE.G2, NOTE.D3, NOTE.A3, NOTE.B3, NOTE.E4],
      ];
      if (beatStep === 0) {
        pads[bar].forEach((f, idx) => {
          this.playSilkPad(ctx, now + idx * 0.04, f, 3.6, 0.068);
        });
      }
      // Gentle waterdrop bell on sparse steps
      if (beatStep === 6 || beatStep === 13) {
        const bells = [NOTE.E5, NOTE.D5, NOTE.C5, NOTE.G5];
        this.playRhodesKey(ctx, now, bells[(bar + beatStep) % bells.length], 1.4, 0.038, true);
      }
    } else if (this.trackId === 'synth-focus') {
      // Smooth warm Juno-style study pulse
      if (beatStep % 4 === 0) this.playSoftKick(ctx, now, 92, 0.44);
      if (beatStep === 4 || beatStep === 12) this.playBrushSnare(ctx, now, 0.14);
      if (beatStep % 2 === 1) this.playSoftHat(ctx, now, 0.045);

      const bassProg = [NOTE.D2, NOTE.Bb2 / 2, NOTE.G2, NOTE.A2];
      const padProg: number[][] = [
        [NOTE.D3, NOTE.F3, NOTE.A3, NOTE.C4],
        [NOTE.Bb3 / 2, NOTE.D3, NOTE.F3, NOTE.A3],
        [NOTE.G3, NOTE.Bb3, NOTE.D4, NOTE.F4],
        [NOTE.A3, NOTE.C4, NOTE.E4, NOTE.G4],
      ];

      // Mellow rolling 8th pluck bass
      if (beatStep % 2 === 0) {
        const root = bassProg[bar];
        const freq = beatStep % 4 === 2 ? root * 2 : root;
        this.playPluckBass(ctx, now, freq, 0.24, 0.2);
      }
      if (beatStep === 0) {
        padProg[bar].forEach((f) => this.playSilkPad(ctx, now, f, 2.1, 0.055));
      }
      // Dreamy glassy top arp
      const chord = padProg[bar];
      if (beatStep % 2 === 1) {
        const arpFreq = chord[(beatStep + bar) % chord.length] * 2;
        this.playRhodesKey(ctx, now, arpFreq, 0.32, 0.045, true);
      }
    } else {
      // Neon Arena Pulse: energetic, tight, heroic — zero screechy oscillators
      if (beatStep % 4 === 0) this.playSoftKick(ctx, now, 110, 0.55);
      if (beatStep === 4 || beatStep === 12) this.playBrushSnare(ctx, now, 0.22);
      if (beatStep % 2 === 0) this.playSoftHat(ctx, now, beatStep % 4 === 2 ? 0.075 : 0.032);

      const roots = [NOTE.A2, NOTE.F2, NOTE.C3 / 2, NOTE.G2];
      const stabs: number[][] = [
        [NOTE.A3, NOTE.C4, NOTE.E4],
        [NOTE.F3, NOTE.A3, NOTE.C4],
        [NOTE.C4, NOTE.E4, NOTE.G4],
        [NOTE.G3, NOTE.B3, NOTE.D4],
      ];

      // Driving pulse bass
      if (beatStep % 2 === 0) {
        this.playPluckBass(ctx, now, roots[bar], 0.22, 0.26);
      }
      if (beatStep === 0 || beatStep === 6 || beatStep === 12) {
        stabs[bar].forEach((f) => this.playWarmPluck(ctx, now, f, 0.28, 0.068));
      }
      if (beatStep === 0 || beatStep === 10) {
        this.playWarmPluck(ctx, now, stabs[bar][2] * 2, 0.35, 0.055, true);
      }
    }
  }

  private playSoftKick(ctx: AudioContext, now: number, startFreq: number, gainAmt: number): void {
    if (!this.musicBus) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.11);

    gain.gain.setValueAtTime(gainAmt, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(this.musicBus);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  private playBrushSnare(ctx: AudioContext, now: number, gainAmt: number): void {
    if (!this.musicBus || !this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1850;
    bp.Q.value = 0.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainAmt, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.musicBus);
    if (this.reverbSend) gain.connect(this.reverbSend);
    src.start(now, Math.random() * 0.5, 0.15);
  }

  private playSoftHat(ctx: AudioContext, now: number, gainAmt: number): void {
    if (!this.musicBus || !this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6200;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainAmt, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.musicBus);
    src.start(now, Math.random() * 0.6, 0.05);
  }

  private playWarmBass(ctx: AudioContext, now: number, freq: number, duration: number, gainAmt: number): void {
    if (!this.musicBus) return;
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    lp.type = 'lowpass';
    lp.frequency.value = 340;

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gainAmt, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(lp);
    lp.connect(g);
    g.connect(this.musicBus);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private playPluckBass(ctx: AudioContext, now: number, freq: number, duration: number, gainAmt: number): void {
    if (!this.musicBus) return;
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(920, now);
    lp.frequency.exponentialRampToValueAtTime(190, now + duration);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gainAmt, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(lp);
    lp.connect(g);
    g.connect(this.musicBus);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private playRhodesKey(
    ctx: AudioContext,
    now: number,
    freq: number,
    duration: number,
    gainAmt: number,
    sendDelay = false
  ): void {
    if (!this.musicBus) return;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 1.0025, now);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2100, now);
    lp.frequency.exponentialRampToValueAtTime(620, now + Math.min(duration, 0.9));

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gainAmt, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc1.connect(lp);
    osc2.connect(lp);
    lp.connect(g);
    g.connect(this.musicBus);
    if (this.reverbSend) g.connect(this.reverbSend);
    if (sendDelay && this.delaySend) g.connect(this.delaySend);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.04);
    osc2.stop(now + duration + 0.04);
  }

  private playSilkPad(
    ctx: AudioContext,
    now: number,
    freq: number,
    duration: number,
    gainAmt: number
  ): void {
    if (!this.musicBus) return;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq * 0.996, now);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 1.004, now);

    lp.type = 'lowpass';
    lp.frequency.value = 950;

    const atk = Math.min(0.65, duration * 0.35);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gainAmt, now + atk);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc1.connect(lp);
    osc2.connect(lp);
    lp.connect(g);
    g.connect(this.musicBus);
    if (this.reverbSend) g.connect(this.reverbSend);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.05);
    osc2.stop(now + duration + 0.05);
  }

  private playWarmPluck(
    ctx: AudioContext,
    now: number,
    freq: number,
    duration: number,
    gainAmt: number,
    sendDelay = false
  ): void {
    if (!this.musicBus) return;
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2400, now);
    lp.frequency.exponentialRampToValueAtTime(480, now + duration);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gainAmt, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(lp);
    lp.connect(g);
    g.connect(this.musicBus);
    if (this.reverbSend) g.connect(this.reverbSend);
    if (sendDelay && this.delaySend) g.connect(this.delaySend);

    osc.start(now);
    osc.stop(now + duration + 0.03);
  }
}

export const musicEngine = new StudyMusicEngine();
