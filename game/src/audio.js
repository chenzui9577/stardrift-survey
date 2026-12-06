// audio.js — all of Stardrift Survey's sound is synthesised live with WebAudio: engine hum,
// scan sweeps, discovery chimes and the warp boom. No audio files, nothing fetched.

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.muted = false;
  }

  // init must be called from a user gesture at least once; afterwards it is a no-op.
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  tone(freq, dur, { type = 'sine', gain = 0.2, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, { gain = 0.25, low = 400, high = 2400, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(high, t0);
    filter.frequency.exponentialRampToValueAtTime(low, t0 + dur);
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  }

  click() {
    this.tone(880, 0.06, { type: 'triangle', gain: 0.12 });
  }

  hover() {
    this.tone(1320, 0.03, { type: 'sine', gain: 0.05 });
  }

  scanStart() {
    this.tone(320, 1.5, { type: 'sawtooth', gain: 0.05, slideTo: 1180 });
  }

  scanPerfect() {
    this.tone(1046, 0.12, { type: 'triangle', gain: 0.18 });
    this.tone(1568, 0.2, { type: 'triangle', gain: 0.16, delay: 0.09 });
  }

  discover(big = false) {
    const notes = big ? [523, 659, 784, 1046, 1318] : [523, 659, 784];
    notes.forEach((f, i) => this.tone(f, 0.34, { type: 'triangle', gain: 0.16, delay: i * 0.09 }));
  }

  alarm() {
    for (let i = 0; i < 3; i++) {
      this.tone(196, 0.16, { type: 'square', gain: 0.14, delay: i * 0.2 });
      this.tone(147, 0.16, { type: 'square', gain: 0.14, delay: i * 0.2 + 0.1 });
    }
    this.noise(0.5, { gain: 0.2 });
  }

  warp() {
    this.noise(1.1, { gain: 0.32, low: 120, high: 3600 });
    this.tone(68, 1.15, { type: 'sine', gain: 0.3, slideTo: 220 });
    this.tone(136, 0.9, { type: 'triangle', gain: 0.12, slideTo: 40, delay: 0.55 });
  }

  engine(on, speedRatio = 0) {
    if (!this.ctx) return;
    if (on && !this.engineOsc) {
      this.engineOsc = this.ctx.createOscillator();
      this.engineGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 220;
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 42;
      this.engineGain.gain.value = 0.0;
      this.engineOsc.connect(filter).connect(this.engineGain).connect(this.master);
      this.engineOsc.start();
    }
    if (this.engineOsc) {
      const target = on ? 0.05 + speedRatio * 0.05 : 0;
      this.engineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
      this.engineOsc.frequency.setTargetAtTime(42 + speedRatio * 46, this.ctx.currentTime, 0.12);
      if (!on) {
        const osc = this.engineOsc;
        this.engineOsc = null;
        window.setTimeout(() => { try { osc.stop(); } catch { /* already stopped */ } }, 500);
      }
    }
  }
}

export const sound = new SoundEngine();
