class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      const saved = localStorage.getItem('runa_tatica_muted');
      if (saved === 'true') this.muted = true;
    } catch {
      // Ignore storage errors
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(val: boolean): void {
    this.muted = val;
    try {
      localStorage.setItem('runa_tatica_muted', String(val));
    } catch {
      // Ignore storage errors
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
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
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0,
    endFreq?: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playBuy(): void {
    this.playTone(587.33, 0.09, 'triangle', 0.08, 0, 783.99);
    this.playTone(880, 0.12, 'sine', 0.06, 0.05);
  }

  public playSell(): void {
    this.playTone(720, 0.08, 'sine', 0.07, 0, 520);
    this.playTone(980, 0.1, 'triangle', 0.05, 0.04);
  }

  public playReroll(): void {
    this.playTone(320, 0.06, 'triangle', 0.05, 0, 460);
    this.playTone(420, 0.07, 'triangle', 0.05, 0.05, 560);
  }

  public playDrop(): void {
    this.playTone(170, 0.08, 'sine', 0.09, 0, 110);
  }

  public playMerge(star: 2 | 3): void {
    const notes = star === 3 ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [440, 554.37, 659.25, 880];
    notes.forEach((n, i) => {
      this.playTone(n, 0.24, 'triangle', 0.09, i * 0.065);
    });
  }

  public playLevelUp(): void {
    [392, 493.88, 587.33, 783.99].forEach((n, i) => {
      this.playTone(n, 0.18, 'sine', 0.075, i * 0.055);
    });
  }

  public playEquip(): void {
    this.playTone(460, 0.09, 'triangle', 0.07, 0, 690);
    this.playTone(690, 0.12, 'sine', 0.06, 0.06, 920);
  }

  public playCombatStart(): void {
    this.playTone(220, 0.22, 'sawtooth', 0.05, 0, 220);
    this.playTone(329.63, 0.34, 'triangle', 0.07, 0.12, 329.63);
  }

  public playSpell(): void {
    this.playTone(480, 0.14, 'sine', 0.04, 0, 740);
  }

  public playHit(): void {
    this.playTone(145, 0.045, 'triangle', 0.03, 0, 85);
  }

  public playVictory(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => {
      this.playTone(n, 0.28, 'triangle', 0.08, i * 0.09);
    });
  }

  public playDefeat(): void {
    [329.63, 293.66, 246.94, 196].forEach((n, i) => {
      this.playTone(n, 0.26, 'sine', 0.07, i * 0.1);
    });
  }
}

export const soundEngine = new SoundEngine();
