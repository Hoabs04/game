/**
 * Bộ tạo hiệu ứng âm thanh vui nhộn bằng Web Audio API (không cần tải file MP3).
 */
class SoundFX {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  _ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freqStart, freqEnd, duration, type = 'sine', volume = 0.15) {
    const ctx = this._ensureCtx();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), ctx.currentTime + duration);

    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  jump() {
    this._tone(240, 560, 0.14, 'sine', 0.14);
  }

  bounce() {
    this._tone(180, 780, 0.22, 'triangle', 0.18);
  }

  collect() {
    this._tone(520, 980, 0.12, 'sine', 0.15);
    setTimeout(() => this._tone(780, 1240, 0.14, 'sine', 0.14), 70);
  }

  squish() {
    this._tone(280, 70, 0.25, 'sawtooth', 0.15);
  }

  push() {
    this._tone(160, 320, 0.12, 'square', 0.1);
  }

  switchClick() {
    this._tone(420, 620, 0.08, 'triangle', 0.12);
  }

  bossBonk() {
    this._tone(140, 45, 0.35, 'sawtooth', 0.22);
  }

  win() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, idx) => {
      setTimeout(() => this._tone(n, n * 1.02, 0.18, 'triangle', 0.15), idx * 100);
    });
  }
}

window.SoundFX = new SoundFX();
