import type { AmbientSoundscape } from '../types/diary';

class PaperAudioFoley {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  // Procedural ambient soundscape engine
  private activeSoundscape: AmbientSoundscape = 'none';
  private ambientVolume = 0.45;
  private ambientNodes: AudioNode[] = [];
  private ambientGain: GainNode | null = null;
  private ambientIntervalId: number | null = null;

  constructor() {
    try {
      const saved =
        typeof window !== 'undefined' ? localStorage.getItem('unspoken2026_muted') : null;
      if (saved === 'true') {
        this.muted = true;
      }
    } catch {
      // Ignore storage access restrictions
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getActiveSoundscape(): AmbientSoundscape {
    return this.activeSoundscape;
  }

  public getAmbientVolume(): number {
    return this.ambientVolume;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem('unspoken2026_muted', String(muted));
    } catch {
      // Ignore storage errors
    }
    if (muted) {
      this.stopAmbientNodes();
    } else if (this.activeSoundscape !== 'none') {
      this.startAmbientNodes(this.activeSoundscape);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setAmbientVolume(volume: number): void {
    this.ambientVolume = Math.max(0.05, Math.min(1, volume));
    if (this.ambientGain && this.ctx) {
      const target = this.getScaledAmbientGain(this.activeSoundscape);
      this.ambientGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
    }
  }

  public setAmbientSoundscape(soundscape: AmbientSoundscape): void {
    if (this.activeSoundscape === soundscape && this.ambientNodes.length > 0 && !this.muted) {
      return;
    }
    this.activeSoundscape = soundscape;
    this.stopAmbientNodes();
    if (!this.muted && soundscape !== 'none') {
      this.startAmbientNodes(soundscape);
    }
  }

  private getScaledAmbientGain(soundscape: AmbientSoundscape): number {
    const base =
      soundscape === 'rain' ? 0.11 : soundscape === 'fireplace' ? 0.14 : soundscape === 'vinyl' ? 0.07 : 0;
    return base * this.ambientVolume;
  }

  private stopAmbientNodes(): void {
    if (this.ambientIntervalId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.ambientIntervalId);
      this.ambientIntervalId = null;
    }
    for (const node of this.ambientNodes) {
      try {
        if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore cleanup errors
      }
    }
    this.ambientNodes = [];
    this.ambientGain = null;
  }

  private startAmbientNodes(soundscape: AmbientSoundscape): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const sampleRate = ctx.sampleRate;
      const durationSec = 3.0;
      const length = Math.floor(sampleRate * durationSec);
      const buffer = ctx.createBuffer(2, length, sampleRate);

      for (let ch = 0; ch < 2; ch++) {
        const data = buffer.getChannelData(ch);
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        let lastOut = 0;

        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          if (soundscape === 'rain') {
            // Soft pink noise steady window rainfall
            b0 = 0.996 * b0 + white * 0.032;
            b1 = 0.982 * b1 + white * 0.04;
            b2 = 0.94 * b2 + white * 0.055;
            data[i] = (b0 + b1 + b2 + white * 0.06) * 0.4;
          } else if (soundscape === 'fireplace') {
            // Warm brownian hearth bed
            lastOut = (lastOut + 0.02 * white) / 1.02;
            data[i] = lastOut * 2.8;
          } else {
            // Midnight vinyl warm room hum + subtle surface whisper
            lastOut = (lastOut + 0.015 * white) / 1.015;
            const microPop = Math.random() > 0.99965 ? (Math.random() - 0.5) * 0.9 : 0;
            data[i] = lastOut * 1.1 + white * 0.035 + microPop;
          }
        }
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      if (soundscape === 'rain') {
        filter.type = 'bandpass';
        filter.frequency.value = 1150;
        filter.Q.value = 0.55;
      } else if (soundscape === 'fireplace') {
        filter.type = 'lowpass';
        filter.frequency.value = 340;
      } else {
        filter.type = 'bandpass';
        filter.frequency.value = 1750;
        filter.Q.value = 0.7;
      }

      const masterGain = ctx.createGain();
      const target = this.getScaledAmbientGain(soundscape);
      masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      masterGain.gain.exponentialRampToValueAtTime(Math.max(0.001, target), ctx.currentTime + 0.65);

      source.connect(filter);
      filter.connect(masterGain);
      masterGain.connect(ctx.destination);
      source.start();

      this.ambientNodes = [source, filter, masterGain];
      this.ambientGain = masterGain;

      // Gentle sporadic crackles for fireplace or delicate raindrop taps on glass
      if (soundscape === 'fireplace' || soundscape === 'rain') {
        this.ambientIntervalId = window.setInterval(() => {
          if (this.muted || !this.ctx || !this.ambientGain) return;
          if (Math.random() > 0.52) return;
          this.triggerAmbientDetail(soundscape);
        }, soundscape === 'fireplace' ? 380 : 520);
      }
    } catch {
      // Ignore Web Audio errors on restricted devices
    }
  }

  private triggerAmbientDetail(soundscape: 'fireplace' | 'rain'): void {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuffer) return;
    try {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value =
        soundscape === 'fireplace' ? 2400 + Math.random() * 2200 : 1800 + Math.random() * 1400;
      filter.Q.value = soundscape === 'fireplace' ? 3.5 : 2.2;

      const g = ctx.createGain();
      const peak = (soundscape === 'fireplace' ? 0.045 : 0.022) * this.ambientVolume;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (soundscape === 'fireplace' ? 0.035 : 0.065));

      src.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      src.start(now, Math.random() * 0.2, 0.08);
    } catch {
      // ignore
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.65);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.14) * 0.35;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  public playPageTurn(direction: 'next' | 'prev' = 'next'): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    try {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.Q.setValueAtTime(1.4, now);
      const startFreq = direction === 'next' ? 900 : 1200;
      const peakFreq = direction === 'next' ? 2350 : 2050;
      bandpass.frequency.setValueAtTime(startFreq, now);
      bandpass.frequency.exponentialRampToValueAtTime(peakFreq, now + 0.14);
      bandpass.frequency.exponentialRampToValueAtTime(750, now + 0.44);

      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.setValueAtTime(320, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.045, now + 0.22);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);

      src.connect(bandpass);
      bandpass.connect(highpass);
      highpass.connect(gain);
      gain.connect(ctx.destination);

      src.start(now);
      src.stop(now + 0.48);

      const settleOsc = ctx.createOscillator();
      settleOsc.type = 'sine';
      settleOsc.frequency.setValueAtTime(118, now + 0.26);
      settleOsc.frequency.exponentialRampToValueAtTime(58, now + 0.39);

      const settleGain = ctx.createGain();
      settleGain.gain.setValueAtTime(0.0001, now + 0.26);
      settleGain.gain.linearRampToValueAtTime(0.028, now + 0.29);
      settleGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.41);

      settleOsc.connect(settleGain);
      settleGain.connect(ctx.destination);
      settleOsc.start(now + 0.26);
      settleOsc.stop(now + 0.42);
    } catch {
      // Ignore audio errors
    }
  }

  public playBookSettle(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(62, now + 0.12);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    } catch {
      // Ignore audio errors
    }
  }
}

export const paperAudio = new PaperAudioFoley();
