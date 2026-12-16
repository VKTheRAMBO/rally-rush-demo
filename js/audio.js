/*
 * Small synthesised sound effects (no audio files, so the game stays tiny).
 * Browsers only allow sound after a tap or click, so call unlock() from the
 * Play button.
 */
(function () {
  'use strict';

  function RRSound() {
    this.ctx = null;
    try { this.muted = localStorage.getItem('rr_muted') === '1'; } catch (e) { this.muted = false; }
  }

  RRSound.prototype.unlock = function () {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (AC) this.ctx = new AC();
  };

  RRSound.prototype.setMuted = function (m) {
    this.muted = m;
    try { localStorage.setItem('rr_muted', m ? '1' : '0'); } catch (e) { /* ignore */ }
  };

  RRSound.prototype.tone = function (freq, endFreq, dur, type, vol, delay) {
    var ctx = this.ctx, t = ctx.currentTime + (delay || 0);
    var osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 1), t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  };

  RRSound.prototype.play = function (name) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    switch (name) {
      case 'hit': this.tone(520, 380, 0.08, 'triangle', 0.25); break;
      case 'perfect':
        this.tone(660, 640, 0.07, 'triangle', 0.25);
        this.tone(990, 980, 0.1, 'triangle', 0.18, 0.06);
        break;
      case 'hitOpp': this.tone(430, 320, 0.08, 'triangle', 0.16); break;
      case 'bounce': this.tone(190, 120, 0.05, 'sine', 0.2); break;
      case 'glass':
        this.tone(1400, 1300, 0.12, 'sine', 0.09);
        this.tone(2100, 2000, 0.09, 'sine', 0.05);
        break;
      case 'swing': this.tone(240, 160, 0.06, 'sine', 0.05); break;
      case 'miss': this.tone(300, 110, 0.32, 'sawtooth', 0.08); break;
      case 'over':
        this.tone(520, 500, 0.12, 'triangle', 0.18);
        this.tone(390, 380, 0.12, 'triangle', 0.18, 0.13);
        this.tone(260, 250, 0.25, 'triangle', 0.18, 0.26);
        break;
    }
  };

  window.RRSound = RRSound;
})();
