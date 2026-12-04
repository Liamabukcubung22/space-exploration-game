// Starlight Prospector — synthesized sound, no audio files.
// One job: every sound effect is built from WebAudio oscillators
// and filtered noise, so the game ships zero audio assets.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.thrustNodes = null;
    this.enabled = true;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.ctx.destination);
  }

  tone({ freq = 440, freqEnd = null, type = 'sine', duration = 0.2, volume = 0.5, delay = 0 }) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + duration);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
  }

  noiseBurst({ duration = 0.15, volume = 0.4, filterFreq = 1200, delay = 0 }) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(t0);
  }

  setThrust(on) {
    if (!this.ctx || !this.enabled) return;
    if (on && !this.thrustNodes) {
      const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      const gain = this.ctx.createGain();
      gain.gain.value = 0.0;
      gain.gain.linearRampToValueAtTime(0.12, this.ctx.currentTime + 0.15);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      source.start();
      this.thrustNodes = { source, gain };
    } else if (!on && this.thrustNodes) {
      const { source, gain } = this.thrustNodes;
      gain.gain.linearRampToValueAtTime(0.0, this.ctx.currentTime + 0.12);
      source.stop(this.ctx.currentTime + 0.2);
      this.thrustNodes = null;
    }
  }

  click() {
    this.tone({ freq: 660, type: 'triangle', duration: 0.07, volume: 0.3 });
  }

  scanPing() {
    this.tone({ freq: 880, freqEnd: 1760, type: 'sine', duration: 0.7, volume: 0.35 });
    this.tone({ freq: 440, freqEnd: 880, type: 'sine', duration: 0.7, volume: 0.2, delay: 0.12 });
  }

  scanFound() {
    this.tone({ freq: 523, type: 'triangle', duration: 0.12, volume: 0.4 });
    this.tone({ freq: 784, type: 'triangle', duration: 0.18, volume: 0.4, delay: 0.1 });
  }

  mineClink() {
    this.noiseBurst({ duration: 0.08, volume: 0.25, filterFreq: 2400 });
    this.tone({ freq: 1900, freqEnd: 1200, type: 'square', duration: 0.05, volume: 0.12 });
  }

  dockClunk() {
    this.noiseBurst({ duration: 0.2, volume: 0.4, filterFreq: 300 });
    this.tone({ freq: 120, freqEnd: 60, type: 'sine', duration: 0.25, volume: 0.5 });
  }

  discoveryChime() {
    [523, 659, 784, 1047].forEach((freq, i) => {
      this.tone({ freq, type: 'triangle', duration: 0.35, volume: 0.35, delay: i * 0.09 });
    });
  }

  alarm() {
    this.tone({ freq: 220, freqEnd: 180, type: 'sawtooth', duration: 0.3, volume: 0.3 });
    this.tone({ freq: 220, freqEnd: 180, type: 'sawtooth', duration: 0.3, volume: 0.3, delay: 0.35 });
  }

  winFanfare() {
    [392, 523, 659, 784, 1047, 1319].forEach((freq, i) => {
      this.tone({ freq, type: 'triangle', duration: 0.4, volume: 0.35, delay: i * 0.11 });
    });
  }
}
