/* Opt-in ambience: brown noise (wind/rain) through a low-pass that closes as dB falls. Starts only on user gesture. */
export class Ambience {
  constructor() { this.ctx = null; this.on = false; }

  async start() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      const ctx = (this.ctx = new Ctx());
      const len = ctx.sampleRate * 4;
      const buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        let last = 0;
        for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
        // fade loop edges to avoid a click
        const f = 4000;
        for (let i = 0; i < f; i++) { const k = i / f; d[i] *= k; d[len - 1 - i] *= k; }
      }
      this.src = ctx.createBufferSource();
      this.src.buffer = buf; this.src.loop = true;
      this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = 0.6; this.lp.frequency.value = 1800;
      this.gust = ctx.createGain(); this.gust.gain.value = 0.5;
      this.master = ctx.createGain(); this.master.gain.value = 0;
      // slow LFO = wind swells
      this.lfo = ctx.createOscillator(); this.lfo.frequency.value = 0.11;
      const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.25;
      this.lfo.connect(lfoGain).connect(this.gust.gain);
      this.src.connect(this.lp).connect(this.gust).connect(this.master).connect(ctx.destination);
      this.src.start(); this.lfo.start();
    }
    await this.ctx.resume();
    this.on = true;
    this.master.gain.setTargetAtTime(this.level, this.ctx.currentTime, 0.6);
    return true;
  }

  stop() {
    if (!this.ctx) return;
    this.on = false;
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
    setTimeout(() => { if (!this.on) this.ctx.suspend(); }, 1200);
  }

  /** db 68 -> 21: filter closes, level falls */
  setDb(db) {
    const k = Math.min(1, Math.max(0, (db - 21) / 47));
    this.level = 0.03 + 0.12 * k;
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime;
    this.lp.frequency.setTargetAtTime(160 + 1900 * k * k, t, 0.4);
    this.master.gain.setTargetAtTime(this.level, t, 0.5);
  }
}
