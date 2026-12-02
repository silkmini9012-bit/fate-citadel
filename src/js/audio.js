/* FATE CITADEL — procedural audio (WebAudio, no files) */
(function (global) {
  'use strict';

  function SFX() {
    this.ctx = null;
    this.master = null;
    this.on = true;
    this.bgmTimer = null;
    this.bgmGain = null;
    this.step = 0;
  }

  SFX.prototype.init = function () {
    if (this.ctx) return;
    var AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.45;
      this.master.connect(this.ctx.destination);
    } catch (e) { this.ctx = null; }
  };

  SFX.prototype.resume = function () {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      try { this.ctx.resume(); } catch (e) { /* ignore */ }
    }
  };

  SFX.prototype.now = function () {
    return this.ctx ? this.ctx.currentTime : 0;
  };

  SFX.prototype.tone = function (freq, dur, type, gain, slide, delay) {
    if (!this.on) return;
    this.init();
    if (!this.ctx) return;
    try {
      var t0 = this.ctx.currentTime + (delay || 0);
      var o = this.ctx.createOscillator();
      var g = this.ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain || 0.2), t0 + Math.min(0.03, dur * 0.3));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(this.master);
      o.start(t0); o.stop(t0 + dur + 0.05);
    } catch (e) { /* ignore */ }
  };

  SFX.prototype.noise = function (dur, gain, freq, type) {
    if (!this.on) return;
    this.init();
    if (!this.ctx) return;
    try {
      var t0 = this.ctx.currentTime;
      var len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      var buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = this.ctx.createBufferSource(); src.buffer = buf;
      var f = this.ctx.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq || 900;
      var g = this.ctx.createGain(); g.gain.value = gain || 0.2;
      src.connect(f); f.connect(g); g.connect(this.master);
      src.start(t0);
    } catch (e) { /* ignore */ }
  };

  SFX.prototype.play = function (name) {
    if (!this.on) return;
    this.resume();
    switch (name) {
      case 'click': this.tone(520, 0.05, 'square', 0.08); break;
      case 'summon':
        this.noise(0.22, 0.12, 1800, 'highpass');
        this.tone(300, 0.18, 'triangle', 0.12, 720);
        this.tone(880, 0.25, 'sine', 0.06, 1320, 0.05);
        break;
      case 'merge':
        this.tone(392, 0.12, 'square', 0.1, 392);
        this.tone(523, 0.12, 'square', 0.1, 523, 0.09);
        this.tone(784, 0.24, 'triangle', 0.13, 784, 0.18);
        break;
      case 'rank':
        this.tone(523, 0.1, 'sawtooth', 0.09, 523);
        this.tone(659, 0.1, 'sawtooth', 0.09, 659, 0.08);
        this.tone(880, 0.3, 'triangle', 0.14, 880, 0.16);
        break;
      case 'crit':
        this.noise(0.09, 0.16, 4200, 'highpass');
        this.tone(1400, 0.08, 'square', 0.06, 900);
        break;
      case 'hit': this.noise(0.06, 0.07, 700); break;
      case 'gate':
        this.tone(90, 0.28, 'sine', 0.28, 45);
        this.noise(0.18, 0.14, 400);
        break;
      case 'boss':
        this.tone(60, 1.2, 'sawtooth', 0.2, 38);
        this.noise(0.8, 0.16, 260);
        break;
      case 'clear':
        this.tone(392, 0.16, 'triangle', 0.12, 392);
        this.tone(523, 0.16, 'triangle', 0.12, 523, 0.12);
        this.tone(659, 0.34, 'triangle', 0.14, 659, 0.24);
        break;
      case 'over':
        this.tone(220, 0.9, 'sawtooth', 0.18, 80);
        this.noise(0.9, 0.12, 300);
        break;
      case 'unlock':
        this.tone(440, 0.1, 'sine', 0.1);
        this.tone(660, 0.1, 'sine', 0.1, 660, 0.08);
        this.tone(990, 0.3, 'sine', 0.12, 990, 0.16);
        break;
      case 'gamble':
        this.noise(0.35, 0.1, 1400, 'bandpass');
        this.tone(180, 0.3, 'square', 0.06, 640);
        break;
      case 'roulette':
        this.noise(0.5, 0.09, 900, 'bandpass');
        this.tone(120, 0.55, 'sawtooth', 0.07, 480);
        this.tone(300, 0.2, 'triangle', 0.05, 900, 0.2);
        break;
      case 'tick':
        this.tone(1180, 0.03, 'square', 0.045);
        break;
      case 'deal':
        this.tone(70, 0.7, 'sawtooth', 0.16, 120);
        this.tone(520, 0.3, 'triangle', 0.06, 700, 0.15);
        break;
      case 'jackpot':
        this.tone(523, 0.12, 'square', 0.1, 523);
        this.tone(659, 0.12, 'square', 0.1, 659, 0.1);
        this.tone(784, 0.12, 'square', 0.1, 784, 0.2);
        this.tone(1046, 0.5, 'triangle', 0.16, 1046, 0.3);
        this.noise(0.6, 0.12, 5000, 'highpass');
        break;
      case 'myth':
        this.tone(65, 1.0, 'sawtooth', 0.22, 65);
        this.tone(392, 0.5, 'triangle', 0.12, 392);
        this.tone(587, 0.5, 'triangle', 0.12, 587, 0.2);
        this.tone(784, 0.9, 'sine', 0.14, 784, 0.4);
        break;
    }
  };

  SFX.prototype.startBgm = function () {
    if (!this.on || !this.ctx || this.bgmTimer) return;
    var self = this;
    this.bgmGain = this.ctx.createGain();
    this.bgmGain.gain.value = 0.55;
    this.bgmGain.connect(this.master);
    var notes = [55, 55, 65.4, 49, 55, 73.4, 55, 49];
    this.step = 0;
    this.bgmTimer = setInterval(function () {
      if (!self.ctx || !self.on) return;
      var n = notes[self.step % notes.length];
      self.drone(n, 3.4, 0.05);
      if (self.step % 4 === 0) self.drone(n * 2, 2.4, 0.026);
      if (self.step % 8 === 3) self.bell(n * 6, 0.03);
      self.step++;
    }, 3000);
    this.drone(55, 4, 0.06);
  };

  SFX.prototype.drone = function (freq, dur, gain) {
    if (!this.ctx || !this.on) return;
    try {
      var t0 = this.ctx.currentTime;
      var o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(gain, t0 + 1.2);
      g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(this.bgmGain || this.master);
      o.start(t0); o.stop(t0 + dur + 0.1);
    } catch (e) { /* ignore */ }
  };

  SFX.prototype.bell = function (freq, gain) {
    if (!this.ctx) return;
    try {
      var t0 = this.ctx.currentTime;
      var o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'triangle'; o.frequency.value = freq;
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.6);
      o.connect(g); g.connect(this.bgmGain || this.master);
      o.start(t0); o.stop(t0 + 2.8);
    } catch (e) { /* ignore */ }
  };

  SFX.prototype.setTension = function (t) {
    this.tension = t || 0;
    if (this.bgmGain) {
      try { this.bgmGain.gain.value = 0.55 + Math.min(3, this.tension) * 0.16; } catch (e) { /* ignore */ }
    }
    if (this.tension >= 2 && this.on && this.ctx) {
      this.tone(146.8, 0.22, 'triangle', 0.05, 146.8);
    }
  };

  SFX.prototype.setEnabled = function (v) {
    this.on = !!v;
    if (this.master) this.master.gain.value = this.on ? 0.45 : 0;
  };

  global.SFX = SFX;
})(typeof globalThis !== 'undefined' ? globalThis : this);
