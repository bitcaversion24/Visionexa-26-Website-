class CosmicSoundEngine {
  private ctx: AudioContext | null = null;
  private isPlaying = false;
  private masterGain: GainNode | null = null;
  private oscs: OscillatorNode[] = [];

  private ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public toggleAmbient(enable: boolean) {
    if (enable && !this.isPlaying) {
      this.startAmbient();
    } else if (!enable && this.isPlaying) {
      this.stopAmbient();
    }
  }

  private startAmbient() {
    this.ensureContext();
    if (!this.ctx) return;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.001, this.ctx.currentTime);
    this.masterGain.gain.exponentialRampToValueAtTime(0.12, this.ctx.currentTime + 1.5);
    this.masterGain.connect(this.ctx.destination);

    // Warm cosmic chord (D2, A2, F#3, C#4)
    const freqs = [73.42, 110.0, 185.0, 277.18];
    this.oscs = freqs.map((f, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = i < 2 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, this.ctx!.currentTime);

      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, this.ctx!.currentTime);

      gain.gain.setValueAtTime(i < 2 ? 0.35 : 0.12, this.ctx!.currentTime);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain!);
      osc.start();
      return osc;
    });

    this.isPlaying = true;
  }

  private stopAmbient() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
    const oldOscs = [...this.oscs];
    setTimeout(() => {
      oldOscs.forEach((o) => {
        try {
          o.stop();
          o.disconnect();
        } catch {
          // ignore
        }
      });
    }, 450);
    this.oscs = [];
    this.isPlaying = false;
  }

  public playNodeSelectChime(pitchMultiplier = 1.0) {
    if (!this.isPlaying) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33 * pitchMultiplier, now);
    osc.frequency.exponentialRampToValueAtTime(880.0 * pitchMultiplier, now + 0.35);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.7);
  }
}

export const soundEngine = new CosmicSoundEngine();
