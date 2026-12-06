const STORAGE_KEY = 'disscord_sound_enabled';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled: boolean;

  constructor() {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
    this.enabled = saved === null ? true : saved === 'true';
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(val: boolean): void {
    this.enabled = val;
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, String(val));
    }
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    startOffset = 0,
    type: OscillatorType = 'sine',
    peakGain = 0.08
  ) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playMessagePop() {
    this.playTone(587.33, 0.07, 0, 'sine', 0.05);
    this.playTone(880, 0.09, 0.045, 'sine', 0.05);
  }

  public playVoiceJoin() {
    this.playTone(493.88, 0.11, 0, 'triangle', 0.08);
    this.playTone(659.25, 0.16, 0.08, 'triangle', 0.09);
  }

  public playVoiceLeave() {
    this.playTone(659.25, 0.1, 0, 'triangle', 0.07);
    this.playTone(440, 0.16, 0.07, 'triangle', 0.07);
  }

  public playMute() {
    this.playTone(420, 0.06, 0, 'sine', 0.06);
    this.playTone(320, 0.08, 0.045, 'sine', 0.05);
  }

  public playUnmute() {
    this.playTone(360, 0.06, 0, 'sine', 0.05);
    this.playTone(520, 0.08, 0.045, 'sine', 0.06);
  }

  public playDeafen() {
    this.playTone(392, 0.07, 0, 'triangle', 0.06);
    this.playTone(293.66, 0.1, 0.055, 'triangle', 0.06);
  }

  public playUndeafen() {
    this.playTone(293.66, 0.07, 0, 'triangle', 0.06);
    this.playTone(440, 0.1, 0.055, 'triangle', 0.06);
  }

  public playCallRingPulse() {
    this.playTone(523.25, 0.18, 0, 'sine', 0.07);
    this.playTone(659.25, 0.2, 0.16, 'sine', 0.07);
    this.playTone(783.99, 0.24, 0.34, 'sine', 0.06);
  }
}

export const soundEngine = new SoundEngine();
