// Synthesis for live effects and offline replays, plus the bundled instrumental.
import theme from '../../assets/last-round.mp3';
import cfg from '../../data/sound.json' with { type: 'json' };

interface Hit { noise: number; q: number; dur: number; gain: number; thump?: number; thumpDur?: number; thumpGain?: number }
export type SoundName = 'glove' | 'block' | 'body' | 'clean' | 'payoff' | 'whiff' | 'step' | 'breath' | 'fall' | 'tick' | 'bell';
export interface Cue { t: number; n: SoundName | 'crowd'; g: number; c?: number }

function noiseBuffer(ctx: BaseAudioContext, sec: number): AudioBuffer {
  const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sec), ctx.sampleRate);
  const d = b.getChannelData(0);
  let h = 22222;
  for (let i = 0; i < d.length; i++) { h = (Math.imul(h, 1664525) + 1013904223) | 0; d[i] = h / 2147483648; }
  return b;
}

class Synth {
  readonly ctx: BaseAudioContext;
  private out: GainNode;
  private noise: AudioBuffer;
  private crowd: GainNode;
  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.connect(ctx.destination);
    this.out = ctx.createGain(); this.out.gain.value = cfg.master; this.out.connect(comp);
    this.noise = noiseBuffer(ctx, 3);
    // Crowd: two bands of filtered noise, slowly wandering.
    this.crowd = ctx.createGain(); this.crowd.gain.value = 0; this.crowd.connect(this.out);
    for (const [f, g] of [[cfg.crowd.low, 1], [cfg.crowd.high, 0.4]]) {
      const s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = 0.7 + g * 0.2;
      const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 0.7;
      const l = ctx.createOscillator(); l.frequency.value = 0.13 + g * 0.2; const lg = ctx.createGain(); lg.gain.value = f * 0.22; l.connect(lg).connect(b.frequency); l.start();
      const v = ctx.createGain(); v.gain.value = g;
      s.connect(b).connect(v).connect(this.crowd); s.start();
    }
  }
  play(n: SoundName, t: number, g = 1): void {
    const c = this.ctx;
    if (n === 'bell') {
      const B = cfg.bell;
      for (const [f, a] of B.partials) {
        const o = c.createOscillator(); o.frequency.value = f;
        const v = c.createGain(); v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(B.gain * a * g, t + 0.004); v.gain.exponentialRampToValueAtTime(0.0001, t + B.dur * (0.4 + a * 0.6));
        o.connect(v).connect(this.out); o.start(t); o.stop(t + B.dur + 0.1);
      }
      return;
    }
    const h = cfg[n] as Hit;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(h.noise, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, h.noise * 0.45), t + h.dur); f.Q.value = h.q;
    const v = c.createGain();
    const soft = n === 'breath' || n === 'whiff';
    v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(Math.max(0.0002, h.gain * g), t + (soft ? h.dur * 0.4 : 0.003)); v.gain.exponentialRampToValueAtTime(0.0001, t + h.dur);
    s.connect(f).connect(v).connect(this.out); s.start(t, (t * 7.3) % 2, h.dur + 0.05);
    if (h.thump) {
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(h.thump * 1.7, t); o.frequency.exponentialRampToValueAtTime(h.thump * 0.6, t + h.thumpDur!);
      const w = c.createGain(); w.gain.setValueAtTime(h.thumpGain! * g, t); w.gain.exponentialRampToValueAtTime(0.0001, t + h.thumpDur!);
      o.connect(w).connect(this.out); o.start(t); o.stop(t + h.thumpDur! + 0.02);
    }
  }
  crowdTo(level: number, t: number, time: number): void {
    this.crowd.gain.setTargetAtTime(level, t, time);
  }
}

export class Sound {
  private live: Synth | null = null;
  on = true;
  music = true;
  private track: GainNode | null = null;
  private level = 0.38;

  constructor() {
    try {
      this.on = localStorage.getItem('seconds-out-sound') !== 'off';
      this.music = localStorage.getItem('seconds-out-music') !== 'off';
    } catch { /* storage unavailable */ }
  }

  private async startTheme(c:AudioContext):Promise<void> {
    const bytes = atob(theme.slice(theme.indexOf(',')+1));
    const source = c.createBufferSource();
    source.buffer = await c.decodeAudioData(Uint8Array.from(bytes,ch=>ch.charCodeAt(0)).buffer);
    source.loop = true;
    this.track = c.createGain();
    this.track.gain.value = this.music ? this.level : 0;
    source.connect(this.track).connect(c.destination);
    source.start();
  }
  mix(screen:string):void {
    this.level = screen === 'fight' || screen === 'radio' ? 0 : screen === 'arcade' ? .24 : screen === 'title' ? .38 : .14;
    if(this.track) this.track.gain.setTargetAtTime(this.music ? this.level : 0,this.track.context.currentTime,.15);
  }
  toggleMusic():void {
    this.music = !this.music;
    if(this.track) this.track.gain.setTargetAtTime(this.music ? this.level : 0,this.track.context.currentTime,.05);
    try { localStorage.setItem('seconds-out-music',this.music?'on':'off'); } catch { /* optional */ }
  }
  log: Cue[] | null = null;       // set by the capture tool
  clock: () => number = () => 0;  // capture time

  unlock(): void {
    if (this.live || this.log || !this.on) return;
    try { const c = new AudioContext(); this.live = new Synth(c); void this.startTheme(c).catch(()=>{}); this.live.crowdTo(cfg.crowd.bed, 0, 1); } catch { this.live = null; }
  }
  toggle(): boolean {
    this.on = !this.on;
    try { localStorage.setItem('seconds-out-sound',this.on?'on':'off'); } catch { /* optional */ }
    const c = this.live?.ctx as AudioContext | undefined;
    if (c) void (this.on ? c.resume() : c.suspend());
    if (this.on) this.unlock();
    return this.on;
  }
  play(n: SoundName, g = 1): void {
    if (this.log) this.log.push({ t: this.clock(), n, g });
    if (this.live && this.on) this.live.play(n, this.live.ctx.currentTime + 0.001, g);
  }
  /** Crowd level 0..1, and how fast it gets there in seconds. */
  crowd(level: number, time: number): void {
    const v = cfg.crowd.bed + (cfg.crowd.roar - cfg.crowd.bed) * level;
    if (this.log) this.log.push({ t: this.clock(), n: 'crowd', g: v, c: time });
    if (this.live && this.on) this.live.crowdTo(v, this.live.ctx.currentTime, time);
  }
}

/** Render logged cues to 16-bit mono PCM for the videos. */
export async function renderCues(cues: Cue[], seconds: number, rate = 44100): Promise<Int16Array> {
  const ctx = new OfflineAudioContext(1, Math.ceil(seconds * rate), rate);
  const s = new Synth(ctx);
  s.crowdTo(cfg.crowd.bed, 0, 0.5);
  for (const c of cues) { if (c.n === 'crowd') s.crowdTo(c.g, c.t, c.c ?? 0.3); else s.play(c.n, c.t, c.g); }
  const buf = (await ctx.startRendering()).getChannelData(0);
  return Int16Array.from(buf, (v) => Math.max(-32767, Math.min(32767, Math.round(v * 32767))));
}
