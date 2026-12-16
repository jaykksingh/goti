// Small wooden sounds made with Web Audio: no sound files.

export class Sound {
  constructor() {
    this.on = localStorage.getItem('goti.sound') !== 'off';
    this.ctx = null;
    this.lastKnock = 0;
  }

  setOn(on) {
    this.on = on;
    localStorage.setItem('goti.sound', on ? 'on' : 'off');
  }

  ac() {
    if (!this.on) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  tone(freq, dur, { type = 'sine', gain = 0.15, when = 0, to = null } = {}) {
    const ac = this.ac();
    if (!ac) return;
    const t = ac.currentTime + when;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ac.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  // A short filtered noise burst: the "tok" of wood on wood.
  tok(freq, dur, gain, q = 4) {
    const ac = this.ac();
    if (!ac) return;
    const t = ac.currentTime;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = q;
    const g = ac.createGain();
    g.gain.value = gain;
    src.connect(bp).connect(g).connect(ac.destination);
    src.start(t);
  }

  pick() { this.tone(540, 0.05, { type: 'triangle', gain: 0.05 }); }
  turn() { this.tone(620, 0.07, { type: 'triangle', gain: 0.05, to: 860 }); }
  place() { this.tok(950, 0.07, 0.9); this.tone(190, 0.09, { gain: 0.18 }); }
  knock() {
    const now = performance.now();
    if (now - this.lastKnock < 140) return;
    this.lastKnock = now;
    this.tok(1500, 0.05, 0.6, 6);
    this.tone(130, 0.06, { gain: 0.12 });
  }
  miss() { this.tone(320, 0.14, { gain: 0.07, to: 210 }); }
  win() {
    [523, 659, 784, 1047].forEach((f, i) =>
      this.tone(f, 0.22, { type: 'triangle', gain: 0.09, when: i * 0.11 }));
  }
}
