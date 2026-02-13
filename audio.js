// ============================================================
// audio.js — Web Audio API engine + all sound synthesis
// Key: A minor | Tempo: 122 BPM | Loop: 4 bars (16 beats)
// ============================================================

const BPM = 122;
const BEAT_DURATION = 60 / BPM;
const TOTAL_BEATS = 16; // 4 bars of 4/4

// --- Shared utilities ---

function createNoiseBuffer(ctx, duration = 2) {
  const size = ctx.sampleRate * duration;
  const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function createReverb(ctx, duration = 2, decay = 2) {
  const length = ctx.sampleRate * duration;
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
  }
  const convolver = ctx.createConvolver();
  convolver.buffer = impulse;
  return convolver;
}

// --- Sound classes (added in subsequent tasks) ---

class Kick {
  constructor(ctx, output, engine) {
    this.ctx = ctx;
    this.output = output;
    this.engine = engine;
  }

  scheduleBeat(time, beat) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, time);
    osc.frequency.exponentialRampToValueAtTime(50, time + 0.05);
    gain.gain.setValueAtTime(0.7, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.3);
    osc.connect(gain);
    gain.connect(this.output);
    osc.start(time);
    osc.stop(time + 0.3);
    this.engine.duck(time);
  }
}

class HiHat {
  constructor(ctx, output, noiseBuffer) {
    this.ctx = ctx;
    this.output = output;
    this.noiseBuffer = noiseBuffer;
  }

  scheduleBeat(time, beat) {
    const sixteenth = BEAT_DURATION / 4;
    for (let i = 0; i < 4; i++) {
      const t = time + i * sixteenth;
      const velocity = i === 0 ? 0.25 : 0.12;
      this._hit(t, velocity);
    }
  }

  _hit(time, velocity) {
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 8000;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(velocity, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.output);
    source.start(time);
    source.stop(time + 0.05);
  }
}

class Clap {
  constructor(ctx, output, noiseBuffer) {
    this.ctx = ctx;
    this.output = output;
    this.noiseBuffer = noiseBuffer;
  }

  scheduleBeat(time, beat) {
    const beatInBar = beat % 4;
    if (beatInBar !== 1 && beatInBar !== 3) return;

    for (let i = 0; i < 3; i++) {
      const t = time + i * 0.01;
      const source = this.ctx.createBufferSource();
      source.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1200;
      filter.Q.value = 0.7;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.3, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.output);
      source.start(t);
      source.stop(t + 0.15);
    }
  }
}

class SubBass {
  constructor(ctx, output) {
    this.ctx = ctx;
    this.output = output;
    this.pattern = [
      { beat: 0, freq: 55 },    // A1
      { beat: 4, freq: 55 },    // A1
      { beat: 8, freq: 55 },    // A1
      { beat: 12, freq: 82.41 }, // E2
    ];
  }

  scheduleBeat(time, beat) {
    const note = this.pattern.find(n => n.beat === beat);
    if (!note) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = note.freq;
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(0.5, time + 0.05);
    gain.gain.setValueAtTime(0.5, time + BEAT_DURATION * 3.5);
    gain.gain.linearRampToValueAtTime(0, time + BEAT_DURATION * 4);
    osc.connect(gain);
    gain.connect(this.output);
    osc.start(time);
    osc.stop(time + BEAT_DURATION * 4);
  }
}

class ChordPad {
  constructor(ctx, output) {
    this.ctx = ctx;
    this.output = output;
    this.nodes = null;
    this.freqs = [220, 261.63, 329.63, 392]; // Am7: A3, C4, E4, G4
  }

  start() {
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.15, this.ctx.currentTime + 1.5);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1800;

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.15;
    lfoGain.gain.value = 600;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    const oscs = [];
    for (const freq of this.freqs) {
      for (const detune of [-6, 6]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = freq;
        osc.detune.value = detune;
        osc.connect(filter);
        osc.start();
        oscs.push(osc);
      }
    }

    filter.connect(gain);
    gain.connect(this.output);

    this.nodes = { oscs, gain, filter, lfo, lfoGain };
  }

  stop() {
    if (!this.nodes) return;
    const { oscs, gain, lfo } = this.nodes;
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + 1);
    setTimeout(() => {
      oscs.forEach(o => { try { o.stop(); } catch(e) {} });
      try { lfo.stop(); } catch(e) {}
    }, 1200);
    this.nodes = null;
  }

  scheduleBeat() {}
}

class DeepStab {
  constructor(ctx, output) {
    this.ctx = ctx;
    this.output = output;
    this.pattern = [0, 3, 7, 10, 12];
    this.freqs = [220, 261.63, 329.63]; // Am: A3, C4, E4
  }

  scheduleBeat(time, beat) {
    if (!this.pattern.includes(beat)) return;

    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2000, time);
    filter.frequency.exponentialRampToValueAtTime(400, time + 0.3);
    filter.Q.value = 2;

    gain.gain.setValueAtTime(0.25, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.35);

    for (const freq of this.freqs) {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = freq;
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + 0.35);
    }

    filter.connect(gain);
    gain.connect(this.output);
  }
}

// --- Engine ---

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sidechainGain = null;
    this.noiseBuffer = null;
    this.reverb = null;
    this.sounds = [];
    this.active = new Array(10).fill(false);
    this.nextBeatTime = 0;
    this.currentBeat = 0;
    this.timerID = null;
    this.onBeat = null;
    this.started = false;
  }

  async init() {
    this.ctx = new AudioContext();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.8;
    this.masterGain.connect(this.ctx.destination);

    this.sidechainGain = this.ctx.createGain();
    this.sidechainGain.connect(this.masterGain);

    this.noiseBuffer = createNoiseBuffer(this.ctx);
    this.reverb = createReverb(this.ctx, 2.5, 2);
    this.reverb.connect(this.masterGain);

    this.sounds = [
      new Kick(this.ctx, this.masterGain, this),                // 0
      new HiHat(this.ctx, this.masterGain, this.noiseBuffer),   // 1
      new Clap(this.ctx, this.masterGain, this.noiseBuffer),    // 2
      new SubBass(this.ctx, this.sidechainGain),                // 3
      new ChordPad(this.ctx, this.sidechainGain),               // 4
      null, // 5: Atmosphere (Task 5)
      null, // 6: Arpeggio (Task 5)
      null, // 7: Lead (Task 5)
      new DeepStab(this.ctx, this.masterGain),                  // 8
      null, // 9: Shimmer (Task 5)
    ];

    this.nextBeatTime = this.ctx.currentTime + 0.1;
    this.currentBeat = 0;
    this.started = true;
    this._schedule();

    console.log('AudioEngine initialized');
  }

  _schedule() {
    const lookahead = 0.1;
    while (this.nextBeatTime < this.ctx.currentTime + lookahead) {
      this._processBeat(this.nextBeatTime, this.currentBeat);
      this.nextBeatTime += BEAT_DURATION;
      this.currentBeat = (this.currentBeat + 1) % TOTAL_BEATS;
    }
    this.timerID = setTimeout(() => this._schedule(), 25);
  }

  _processBeat(time, beat) {
    for (let i = 0; i < this.sounds.length; i++) {
      if (this.active[i] && this.sounds[i]) {
        this.sounds[i].scheduleBeat(time, beat);
      }
    }
    const delay = Math.max(0, (time - this.ctx.currentTime) * 1000);
    setTimeout(() => { if (this.onBeat) this.onBeat(beat); }, delay);
  }

  toggle(index) {
    this.active[index] = !this.active[index];
    const sound = this.sounds[index];
    if (!sound) return this.active[index];

    if (this.active[index]) {
      if (sound.start) sound.start();
    } else {
      if (sound.stop) sound.stop();
    }
    return this.active[index];
  }

  duck(time) {
    this.sidechainGain.gain.setValueAtTime(0.3, time);
    this.sidechainGain.gain.linearRampToValueAtTime(1, time + BEAT_DURATION * 0.75);
  }
}
