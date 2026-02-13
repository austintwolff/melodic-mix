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

    this.sounds = [];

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
