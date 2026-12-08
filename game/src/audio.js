// audio.js — every sound in Senja Kickoff is synthesised with WebAudio: there are
// no audio files. A referee's whistle is two square-wave blips, a kick is a short
// filtered thump, and the crowd is filtered noise that swells when the ball
// crosses the line. The context only starts after a real user gesture, and every
// method is safe to call before that (it simply stays silent).

export class Sound {
  constructor() {
    this.ctx = null;
    this.crowdGain = null;
    this.excitement = 0;
  }

  /** Call from any user gesture; builds the context and the crowd bed once. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      this.ctx = new AudioContext();
    } catch {
      return;
    }
    // The crowd bed: looped noise through a bandpass, gain set by excitement.
    const seconds = 2;
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * seconds, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03; // brownish, like a distant stand
      data[i] = last * 3.2;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 700;
    filter.Q.value = 0.6;
    this.crowdGain = this.ctx.createGain();
    this.crowdGain.gain.value = 0.015;
    source.connect(filter).connect(this.crowdGain).connect(this.ctx.destination);
    source.start();
  }

  /** Keep the crowd bed tracking how tense the match feels (0 calm – 1 roaring). */
  setExcitement(level, when = 0.4) {
    this.excitement = level;
    if (!this.ctx || !this.crowdGain) return;
    const target = 0.015 + level * 0.075;
    this.crowdGain.gain.setTargetAtTime(target, this.ctx.currentTime, when);
  }

  tone(freq, dur, type = 'square', vol = 0.08, when = 0, slideTo = null) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  /** One short blast, or a long final one. */
  whistle(long = false) {
    const blasts = long ? [0, 0.22, 0.44] : [0];
    for (const at of blasts) {
      this.tone(2350, long ? 0.34 : 0.16, 'square', 0.05, at);
      this.tone(2510, long ? 0.34 : 0.16, 'square', 0.035, at);
    }
  }

  /** The thump of boot on ball; harder kicks are lower and louder. */
  kick(power = 0.5) {
    this.tone(120 - power * 45, 0.09, 'sine', 0.12 + power * 0.14, 0, 45);
  }

  /** A defender's boot scraping in, or a body check. */
  thud() {
    this.tone(85, 0.08, 'sine', 0.1, 0, 50);
  }

  /** The crowd's roar on a goal: a fast swell of the bed plus a bright lift. */
  cheer() {
    this.setExcitement(1, 0.08);
    this.tone(520, 0.5, 'triangle', 0.03, 0, 780);
    this.tone(660, 0.6, 'triangle', 0.025, 0.08, 990);
  }

  /** A short disappointed "oooh" when a shot whistles wide. */
  groan() {
    this.tone(300, 0.35, 'triangle', 0.03, 0, 190);
  }
}
