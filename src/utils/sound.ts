/**
 * Lightweight Web Audio API sound effects + continuous wave tone synthesizer.
 * Zero external audio assets needed; respects global mute state.
 */

class SoundManager {
  private ctx: AudioContext | null = null;
  private enabled = true;

  // Continuous oscillator for Waves & Sound lab
  private waveOsc: OscillatorNode | null = null;
  private waveGain: GainNode | null = null;

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.stopWaveTone();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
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

  public playClick() {
    if (!this.enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(580, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(340, ctx.currentTime + 0.045);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.05);
  }

  public playSuccess() {
    if (!this.enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const start = ctx.currentTime + idx * 0.085;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  public playUnlock() {
    if (!this.enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const start = ctx.currentTime + idx * 0.07;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.09, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.42);
    });
  }

  public playAlert() {
    if (!this.enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(150, ctx.currentTime + 0.16);
    gain.gain.setValueAtTime(0.07, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
  }

  // Real-time continuous tone for the Waves & Sound simulation!
  public startOrUpdateWaveTone(frequencyHz: number, amplitudeRatio: number, waveform: OscillatorType = 'sine') {
    if (!this.enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;

    const clampedFreq = Math.min(1200, Math.max(110, frequencyHz));
    const clampedVol = Math.min(0.22, Math.max(0.01, amplitudeRatio * 0.2));

    if (!this.waveOsc || !this.waveGain) {
      this.waveOsc = ctx.createOscillator();
      this.waveGain = ctx.createGain();
      this.waveOsc.type = waveform;
      this.waveOsc.frequency.setValueAtTime(clampedFreq, ctx.currentTime);
      this.waveGain.gain.setValueAtTime(0.001, ctx.currentTime);
      this.waveGain.gain.linearRampToValueAtTime(clampedVol, ctx.currentTime + 0.05);
      this.waveOsc.connect(this.waveGain);
      this.waveGain.connect(ctx.destination);
      this.waveOsc.start();
    } else {
      this.waveOsc.type = waveform;
      this.waveOsc.frequency.setTargetAtTime(clampedFreq, ctx.currentTime, 0.03);
      this.waveGain.gain.setTargetAtTime(clampedVol, ctx.currentTime, 0.03);
    }
  }

  public stopWaveTone() {
    if (this.waveOsc && this.waveGain && this.ctx) {
      try {
        const now = this.ctx.currentTime;
        this.waveGain.gain.setTargetAtTime(0.0001, now, 0.02);
        const oscRef = this.waveOsc;
        setTimeout(() => {
          try {
            oscRef.stop();
            oscRef.disconnect();
          } catch {
            // already stopped
          }
        }, 80);
      } catch {
        // ignore
      }
    }
    this.waveOsc = null;
    this.waveGain = null;
  }
}

export const sound = new SoundManager();
