(function () {
  'use strict';

  class GameAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuffer = null;
      this.ambient = null;
      this.ready = false;
      this.muted = false;
      this.lastHit = 0;
    }

    init() {
      if (this.ready) {
        this.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.82;
        this.master.connect(this.ctx.destination);

        const len = Math.floor(this.ctx.sampleRate * 1.6);
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

        this.startAmbient();
        this.ready = true;
        this.resume();
      } catch (err) {
        this.ready = false;
      }
    }

    resume() {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(muted) {
      this.muted = !!muted;
      if (this.master && this.ctx) {
        const t = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(t);
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.82, t, 0.03);
      }
    }

    startAmbient() {
      const ctx = this.ctx;
      if (!ctx || !this.noiseBuffer) return;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 820;
      bp.Q.value = 0.55;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1500;
      lp.Q.value = 0.4;

      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      gain.gain.setTargetAtTime(0.035, ctx.currentTime, 1.4);

      src.connect(bp);
      bp.connect(lp);
      lp.connect(gain);
      gain.connect(this.master);
      src.start();

      const hum = ctx.createOscillator();
      hum.type = 'sine';
      hum.frequency.value = 58;
      const humGain = ctx.createGain();
      humGain.gain.value = 0.014;
      hum.connect(humGain);
      humGain.connect(this.master);
      hum.start();

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.09;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.012;
      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);
      lfo.start();

      this.ambient = { src, gain, hum, lfo };
    }

    tone(opts) {
      if (!this.ready || !this.ctx) return;
      const ctx = this.ctx;
      const t0 = ctx.currentTime + (opts.delay || 0);
      const osc = ctx.createOscillator();
      osc.type = opts.type || 'sine';
      osc.frequency.setValueAtTime(Math.max(20, opts.from || 440), t0);
      if (opts.to && opts.to !== opts.from) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), t0 + opts.dur);
      }
      const g = ctx.createGain();
      const peak = Math.max(0.0002, opts.gain || 0.08);
      const atk = opts.attack == null ? 0.006 : opts.attack;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + atk);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
      osc.connect(g);
      let out = g;
      if (opts.lowpass) {
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = opts.lowpass;
        g.connect(f);
        out = f;
      }
      out.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + opts.dur + 0.03);
    }

    noise(opts) {
      if (!this.ready || !this.ctx || !this.noiseBuffer) return;
      const ctx = this.ctx;
      const t0 = ctx.currentTime + (opts.delay || 0);
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = opts.filter || 'bandpass';
      f.frequency.setValueAtTime(opts.freqFrom || 900, t0);
      if (opts.freqTo && opts.freqTo !== opts.freqFrom) {
        f.frequency.exponentialRampToValueAtTime(Math.max(30, opts.freqTo), t0 + opts.dur);
      }
      f.Q.value = opts.q == null ? 0.9 : opts.q;
      const g = ctx.createGain();
      const peak = Math.max(0.0002, opts.gain || 0.07);
      const atk = opts.attack == null ? 0.004 : opts.attack;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + atk);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
      src.connect(f);
      f.connect(g);
      g.connect(this.master);
      src.start(t0, Math.random() * 0.5);
      src.stop(t0 + opts.dur + 0.03);
    }

    uiClick() {
      this.tone({ type: 'triangle', from: 520, to: 760, dur: 0.07, gain: 0.05 });
    }

    start() {
      this.noise({ filter: 'bandpass', freqFrom: 500, freqTo: 1800, dur: 0.35, gain: 0.07, q: 0.7 });
      this.tone({ type: 'triangle', from: 220, to: 440, dur: 0.28, gain: 0.1 });
      this.tone({ type: 'triangle', from: 440, to: 660, dur: 0.24, gain: 0.08, delay: 0.13 });
    }

    shoot() {
      const base = 760 + Math.random() * 90;
      this.tone({ type: 'square', from: base, to: 260, dur: 0.055, gain: 0.032, lowpass: 2800 });
      this.noise({ filter: 'highpass', freqFrom: 2600, dur: 0.035, gain: 0.02 });
    }

    hit() {
      if (!this.ready || !this.ctx) return;
      const now = this.ctx.currentTime;
      if (now - this.lastHit < 0.045) return;
      this.lastHit = now;
      this.tone({ type: 'triangle', from: 1200 + Math.random() * 260, to: 620, dur: 0.05, gain: 0.035 });
      this.noise({ filter: 'highpass', freqFrom: 3000, dur: 0.03, gain: 0.022 });
    }

    deflect() {
      this.tone({ type: 'sine', from: 340, to: 190, dur: 0.09, gain: 0.035 });
    }

    hurt() {
      this.tone({ type: 'sawtooth', from: 190, to: 70, dur: 0.26, gain: 0.13, lowpass: 900 });
      this.noise({ filter: 'lowpass', freqFrom: 900, freqTo: 180, dur: 0.22, gain: 0.11 });
      this.tone({ type: 'square', from: 92, to: 55, dur: 0.2, gain: 0.06 });
    }

    dodge() {
      this.noise({ filter: 'bandpass', freqFrom: 380, freqTo: 1900, dur: 0.2, gain: 0.075, q: 1.4 });
      this.tone({ type: 'sine', from: 520, to: 900, dur: 0.14, gain: 0.035 });
    }

    warn() {
      this.tone({ type: 'square', from: 620, to: 620, dur: 0.09, gain: 0.055, lowpass: 1800 });
      this.tone({ type: 'square', from: 820, to: 820, dur: 0.09, gain: 0.055, delay: 0.11, lowpass: 1800 });
    }

    bossDash() {
      this.tone({ type: 'sawtooth', from: 240, to: 68, dur: 0.32, gain: 0.14, lowpass: 1200 });
      this.noise({ filter: 'bandpass', freqFrom: 1500, freqTo: 260, dur: 0.34, gain: 0.14, q: 0.8 });
      this.tone({ type: 'sine', from: 84, to: 44, dur: 0.34, gain: 0.16 });
    }

    slash() {
      this.noise({ filter: 'bandpass', freqFrom: 2600, freqTo: 520, dur: 0.3, gain: 0.14, q: 1.1 });
      this.tone({ type: 'sawtooth', from: 520, to: 130, dur: 0.25, gain: 0.08, lowpass: 1600 });
    }

    crash() {
      this.noise({ filter: 'lowpass', freqFrom: 1500, freqTo: 140, dur: 0.42, gain: 0.2 });
      this.tone({ type: 'triangle', from: 170, to: 50, dur: 0.38, gain: 0.2 });
      this.tone({ type: 'square', from: 900, to: 280, dur: 0.16, gain: 0.06, delay: 0.02 });
    }

    stunEnd() {
      this.tone({ type: 'triangle', from: 760, to: 280, dur: 0.16, gain: 0.06 });
      this.tone({ type: 'square', from: 300, to: 440, dur: 0.12, gain: 0.04, delay: 0.12 });
    }

    phase() {
      this.tone({ type: 'sine', from: 130, to: 42, dur: 0.8, gain: 0.24 });
      this.tone({ type: 'triangle', from: 330, to: 660, dur: 0.35, gain: 0.09, delay: 0.05 });
      this.tone({ type: 'triangle', from: 495, to: 990, dur: 0.4, gain: 0.08, delay: 0.16 });
      this.noise({ filter: 'bandpass', freqFrom: 320, freqTo: 2400, dur: 0.55, gain: 0.09, q: 0.7 });
    }

    rage() {
      this.tone({ type: 'sawtooth', from: 130, to: 320, dur: 0.5, gain: 0.11, lowpass: 1100 });
      this.noise({ filter: 'bandpass', freqFrom: 500, freqTo: 2800, dur: 0.5, gain: 0.09, q: 0.8 });
    }

    pickup(kind) {
      if (kind === 'rapid') {
        this.tone({ type: 'triangle', from: 520, to: 780, dur: 0.1, gain: 0.07 });
        this.tone({ type: 'triangle', from: 780, to: 1180, dur: 0.13, gain: 0.07, delay: 0.08 });
      } else {
        this.tone({ type: 'sine', from: 660, to: 660, dur: 0.12, gain: 0.07 });
        this.tone({ type: 'sine', from: 880, to: 880, dur: 0.16, gain: 0.07, delay: 0.09 });
      }
    }

    victory() {
      const notes = [392, 523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        this.tone({ type: 'triangle', from: f, to: f, dur: 0.32, gain: 0.085, delay: i * 0.11 });
        this.tone({ type: 'sine', from: f / 2, to: f / 2, dur: 0.3, gain: 0.05, delay: i * 0.11 });
      });
      this.noise({ filter: 'highpass', freqFrom: 2600, dur: 0.5, gain: 0.045, delay: 0.42 });
    }

    defeat() {
      const notes = [330, 277.18, 220, 164.81];
      notes.forEach((f, i) => {
        this.tone({ type: 'sawtooth', from: f, to: f * 0.94, dur: 0.34, gain: 0.075, delay: i * 0.15, lowpass: 1200 });
        this.tone({ type: 'sine', from: f / 2, to: f / 2, dur: 0.36, gain: 0.08, delay: i * 0.15 });
      });
    }

    mobDie() {
      this.tone({ type: 'triangle', from: 540, to: 190, dur: 0.14, gain: 0.07 });
      this.noise({ filter: 'bandpass', freqFrom: 1900, freqTo: 500, dur: 0.15, gain: 0.055, q: 1.0 });
    }

    formBreak() {
      this.tone({ type: 'sine', from: 150, to: 46, dur: 0.7, gain: 0.22 });
      this.tone({ type: 'triangle', from: 392, to: 784, dur: 0.3, gain: 0.085, delay: 0.04 });
      this.tone({ type: 'triangle', from: 587, to: 1175, dur: 0.32, gain: 0.075, delay: 0.14 });
      this.noise({ filter: 'bandpass', freqFrom: 420, freqTo: 2600, dur: 0.5, gain: 0.09, q: 0.7 });
    }

    clearLevel() {
      const notes = [392, 523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((f, i) => {
        this.tone({ type: 'triangle', from: f, to: f, dur: 0.34, gain: 0.085, delay: i * 0.095 });
        this.tone({ type: 'sine', from: f / 2, to: f / 2, dur: 0.32, gain: 0.05, delay: i * 0.095 });
      });
      this.noise({ filter: 'highpass', freqFrom: 2400, dur: 0.6, gain: 0.05, delay: 0.38 });
    }

    slam() {
      this.tone({ type: 'sine', from: 120, to: 40, dur: 0.42, gain: 0.24 });
      this.noise({ filter: 'lowpass', freqFrom: 1300, freqTo: 120, dur: 0.38, gain: 0.16 });
    }

    summon() {
      this.tone({ type: 'triangle', from: 180, to: 420, dur: 0.22, gain: 0.07 });
      this.tone({ type: 'triangle', from: 420, to: 210, dur: 0.22, gain: 0.06, delay: 0.1 });
      this.noise({ filter: 'bandpass', freqFrom: 700, freqTo: 1700, dur: 0.28, gain: 0.055, q: 0.9 });
    }

    rainCast() {
      this.tone({ type: 'sine', from: 880, to: 1320, dur: 0.14, gain: 0.05 });
      this.noise({ filter: 'highpass', freqFrom: 2800, dur: 0.2, gain: 0.04 });
    }

    spiralStart() {
      this.tone({ type: 'sawtooth', from: 220, to: 440, dur: 0.28, gain: 0.08, lowpass: 1500 });
      this.noise({ filter: 'bandpass', freqFrom: 900, freqTo: 2100, dur: 0.34, gain: 0.07, q: 0.8 });
    }

    bossShot() {
      this.tone({ type: 'square', from: 420, to: 170, dur: 0.08, gain: 0.04, lowpass: 1800 });
      this.noise({ filter: 'bandpass', freqFrom: 1300, freqTo: 500, dur: 0.09, gain: 0.04, q: 1.1 });
    }

    reloadStart() {
      this.tone({ type: 'square', from: 300, to: 180, dur: 0.07, gain: 0.045, lowpass: 1600 });
      this.noise({ filter: 'bandpass', freqFrom: 1700, freqTo: 700, dur: 0.12, gain: 0.04, q: 1.4 });
    }

    reloadDone() {
      this.tone({ type: 'triangle', from: 360, to: 520, dur: 0.08, gain: 0.065 });
      this.noise({ filter: 'highpass', freqFrom: 2200, dur: 0.05, gain: 0.045, delay: 0.03 });
    }
  }

  window.GameAudio = GameAudio;
})();
