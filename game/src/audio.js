// audio.js — every sound in Nusantara Derby is synthesised live with
// WebAudio: boot kicks, the referee's whistle, a crowd that murmurs
// through the match and erupts when the ball crosses the line.
// No audio files, nothing downloaded, all of it original.

export class SoundBox {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.crowdGain = null;
  }

  // Browsers only allow sound after a gesture, so the context is built
  // lazily on the first click or key press and reused after that.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);
    this.startCrowdMurmur();
  }

  // A soft bed of filtered noise stands in for thirty thousand people.
  startCrowdMurmur() {
    const ctx = this.ctx;
    const seconds = 2;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // brownish, like distant voices
      data[i] = last * 3.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 640;
    filter.Q.value = 0.6;
    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = 0.05;
    source.connect(filter).connect(this.crowdGain).connect(this.master);
    source.start();
  }

  // The crowd surges for a goal, then settles back to its murmur.
  cheer() {
    if (!this.ctx || !this.crowdGain) return;
    const t = this.ctx.currentTime;
    this.crowdGain.gain.cancelScheduledValues(t);
    this.crowdGain.gain.setValueAtTime(this.crowdGain.gain.value, t);
    this.crowdGain.gain.linearRampToValueAtTime(0.34, t + 0.12);
    this.crowdGain.gain.exponentialRampToValueAtTime(0.05, t + 2.4);
    this.horn();
  }

  // A short stadium horn blast layered under the cheer.
  horn() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const freq of [233, 349]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.06, t + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      osc.connect(gain).connect(this.master);
      osc.start(t);
      osc.stop(t + 1);
    }
  }

  // A boot meeting the ball: a low thump whose weight follows the power.
  kick(power = 0.5) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150 + power * 60, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.25 + power * 0.4, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  // The referee's whistle: a trilling square wave, one blast or three.
  whistle(blasts = 1) {
    if (!this.ctx) return;
    for (let b = 0; b < blasts; b++) {
      const t = this.ctx.currentTime + b * 0.28;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = 2350;
      const trill = this.ctx.createOscillator();
      trill.frequency.value = 34;
      const trillGain = this.ctx.createGain();
      trillGain.gain.value = 260;
      trill.connect(trillGain).connect(osc.frequency);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.05, t + 0.02);
      gain.gain.setValueAtTime(0.05, t + 0.16);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      osc.connect(gain).connect(this.master);
      osc.start(t);
      trill.start(t);
      osc.stop(t + 0.22);
      trill.stop(t + 0.22);
    }
  }
}
