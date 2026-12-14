(function (global) {
  const StateIO = (global.StateIO = global.StateIO || {});

  class SoundFX {
    constructor() {
      this.enabled = true;
      this.ctx = null;
    }

    ensureContext() {
      if (!this.enabled) return null;
      if (!this.ctx && (global.AudioContext || global.webkitAudioContext)) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    tone(freq, duration, type = 'sine', gain = 0.08, delay = 0) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + duration + 0.02);
    }

    playLaunch() {
      this.tone(420, 0.09, 'triangle', 0.07);
      this.tone(560, 0.08, 'triangle', 0.05, 0.03);
    }

    playCapture(isPlayer) {
      if (isPlayer) {
        this.tone(523.25, 0.14, 'sine', 0.09);
        this.tone(659.25, 0.16, 'sine', 0.09, 0.06);
      } else {
        this.tone(240, 0.14, 'sawtooth', 0.04);
      }
    }

    playVictory() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.tone(f, 0.25, 'triangle', 0.1, i * 0.09);
      });
    }

    playDefeat() {
      [392, 349.23, 311.13, 261.63].forEach((f, i) => {
        this.tone(f, 0.28, 'sine', 0.09, i * 0.11);
      });
    }
  }

  StateIO.audio = new SoundFX();
})(window);
