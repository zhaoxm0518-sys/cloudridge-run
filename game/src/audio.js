// audio.js — synthesized sound only: a puttering engine whose pitch
// follows the throttle, a chime for each ring, wind in a dive and a
// thud for the ridge. Starts on the first key or click.

export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  start() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);

    // Engine: two detuned saws through a low-pass, puttering via LFO.
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 520;
    this.oscA = this.ctx.createOscillator();
    this.oscB = this.ctx.createOscillator();
    this.oscA.type = "sawtooth";
    this.oscB.type = "square";
    this.oscA.connect(filter);
    this.oscB.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.oscA.start();
    this.oscB.start();
    this.filter = filter;
  }

  setEngine(throttle, speed, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = 52 + throttle * 88;
    this.oscA.frequency.setTargetAtTime(rpm, t, 0.08);
    this.oscB.frequency.setTargetAtTime(rpm * 1.5 + 2, t, 0.08);
    this.filter.frequency.setTargetAtTime(360 + throttle * 700 + speed * 2, t, 0.1);
    this.engineGain.gain.setTargetAtTime(
      this.muted || !flying ? 0 : 0.028 + throttle * 0.05, t, 0.12);
  }

  tone(freq, dur, type = "sine", gain = 0.16, when = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  ring(combo) {
    const base = 660 + Math.min(4, combo) * 90;
    this.tone(base, 0.32, "sine", 0.18);
    this.tone(base * 1.5, 0.42, "sine", 0.13, 0.07);
  }

  scrape() {
    this.tone(88, 0.34, "sawtooth", 0.22);
    this.tone(57, 0.44, "square", 0.18, 0.03);
  }

  landed() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.5, "triangle", 0.16, i * 0.11));
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
