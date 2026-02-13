# Melodic Mix Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a browser-based music mixer game (Incredibox-style) with 10 toggleable characters producing melodic house sounds in the style of Lane 8.

**Architecture:** Vanilla HTML/CSS/JS with ES modules. Hybrid rendering: DOM for character interaction, Canvas for atmospheric background. All audio synthesized via Web Audio API — no external audio files. All sounds in A minor at 122 BPM, any combination harmonizes.

**Tech Stack:** HTML5 Canvas, Web Audio API, CSS animations, ES modules. Zero dependencies.

---

### Task 1: Project Scaffold

**Files:**
- Create: `index.html`
- Create: `style.css`
- Create: `app.js`
- Create: `audio.js`
- Create: `visuals.js`

**Step 1: Create `index.html`**

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Melodic Mix</title>
  <link rel="stylesheet" href="style.css">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;600&display=swap" rel="stylesheet">
</head>
<body>
  <canvas id="bg-canvas"></canvas>

  <h1 class="title">Melodic Mix</h1>
  <p class="subtitle">click to begin</p>

  <div class="characters" id="characters"></div>

  <script type="module" src="app.js"></script>
</body>
</html>
```

**Step 2: Create `style.css`**

```css
* { margin: 0; padding: 0; box-sizing: border-box; }

body {
  background: linear-gradient(135deg, #0a0a1a, #1a0a2e);
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-family: 'Inter', sans-serif;
  color: #fff;
  overflow: hidden;
  user-select: none;
}
```

**Step 3: Create `audio.js`**

```javascript
export class AudioEngine {
  constructor() {
    this.ctx = null;
  }
  async init() {
    this.ctx = new AudioContext();
    console.log('AudioEngine initialized');
  }
}
```

**Step 4: Create `visuals.js`**

```javascript
export class CanvasBackground {
  constructor(canvas) {
    this.canvas = canvas;
    console.log('CanvasBackground initialized');
  }
  start() {}
}
```

**Step 5: Create `app.js`**

```javascript
import { AudioEngine } from './audio.js';
import { CanvasBackground } from './visuals.js';

console.log('Melodic Mix loaded');
```

**Step 6: Verify scaffold loads**

Run: `cd /Users/austinwolff/melodic-mix && npx serve .`

Open `http://localhost:3000`. Expect: dark gradient background, "Melodic Mix" title, "click to begin" subtitle, no console errors.

**Step 7: Commit**

```bash
git add index.html style.css app.js audio.js visuals.js
git commit -m "feat: project scaffold with empty modules"
```

---

### Task 2: Audio Engine Core

**Files:**
- Modify: `audio.js`

**Context:** The engine uses the "two clocks" pattern — a `setTimeout` loop checks every 25ms and schedules audio events ~100ms ahead using `AudioContext.currentTime`. This prevents glitches while keeping visual callbacks in sync. The engine manages a 16-beat cycle (4 bars × 4 beats at 122 BPM). Each sound registers with the engine and gets called on every beat with the precise scheduled time.

**Step 1: Implement the full audio engine skeleton**

Replace `audio.js` with:

```javascript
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
    this.sidechainGain = null; // pads/atmosphere duck when kick plays
    this.noiseBuffer = null;
    this.reverb = null;
    this.sounds = [];
    this.active = new Array(10).fill(false);
    this.nextBeatTime = 0;
    this.currentBeat = 0;
    this.timerID = null;
    this.onBeat = null; // callback for visual sync
    this.started = false;
  }

  async init() {
    this.ctx = new AudioContext();

    // Master output chain
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.8;
    this.masterGain.connect(this.ctx.destination);

    // Sidechain gain — pads/atmosphere route through here
    this.sidechainGain = this.ctx.createGain();
    this.sidechainGain.connect(this.masterGain);

    // Shared resources
    this.noiseBuffer = createNoiseBuffer(this.ctx);
    this.reverb = createReverb(this.ctx, 2.5, 2);
    this.reverb.connect(this.masterGain);

    // Create all 10 sounds (populated in later tasks)
    this.sounds = [];

    // Start scheduler
    this.nextBeatTime = this.ctx.currentTime + 0.1;
    this.currentBeat = 0;
    this.started = true;
    this._schedule();

    console.log('AudioEngine initialized');
  }

  _schedule() {
    const lookahead = 0.1; // schedule 100ms ahead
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
    // Fire visual callback on the main thread (approximate timing)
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

  // Sidechain duck — called by kick on each hit
  duck(time) {
    this.sidechainGain.gain.setValueAtTime(0.3, time);
    this.sidechainGain.gain.linearRampToValueAtTime(1, time + BEAT_DURATION * 0.75);
  }
}
```

**Step 2: Verify engine runs**

Open browser console, run:
```javascript
import('./audio.js').then(m => { window.engine = new m.AudioEngine(); engine.init(); });
```
Expected: "AudioEngine initialized" in console, no errors.

**Step 3: Commit**

```bash
git add audio.js
git commit -m "feat: audio engine core with scheduling and sidechain"
```

---

### Task 3: Percussion Sounds — Kick, Hi-Hat, Clap

**Files:**
- Modify: `audio.js` (add 3 sound classes, register them in `init()`)

**Step 1: Add Kick class**

Add above the `// --- Engine ---` comment in `audio.js`:

```javascript
class Kick {
  constructor(ctx, output, engine) {
    this.ctx = ctx;
    this.output = output;
    this.engine = engine;
  }

  scheduleBeat(time, beat) {
    // Four-on-the-floor: every beat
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

    // Trigger sidechain duck
    this.engine.duck(time);
  }
}
```

**Step 2: Add HiHat class**

```javascript
class HiHat {
  constructor(ctx, output, noiseBuffer) {
    this.ctx = ctx;
    this.output = output;
    this.noiseBuffer = noiseBuffer;
  }

  scheduleBeat(time, beat) {
    // 4 sixteenth notes per beat
    const sixteenth = BEAT_DURATION / 4;
    for (let i = 0; i < 4; i++) {
      const t = time + i * sixteenth;
      const velocity = i === 0 ? 0.25 : 0.12; // accent on beat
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
```

**Step 3: Add Clap class**

```javascript
class Clap {
  constructor(ctx, output, noiseBuffer) {
    this.ctx = ctx;
    this.output = output;
    this.noiseBuffer = noiseBuffer;
  }

  scheduleBeat(time, beat) {
    // Beats 2 and 4 of each bar = indices 1,3 within each bar
    const beatInBar = beat % 4;
    if (beatInBar !== 1 && beatInBar !== 3) return;

    // Layer 3 short bursts for realism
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
```

**Step 4: Register percussion sounds in `init()`**

In the `init()` method, replace `this.sounds = [];` with:

```javascript
    this.sounds = [
      new Kick(this.ctx, this.masterGain, this),       // 0
      new HiHat(this.ctx, this.masterGain, this.noiseBuffer), // 1
      new Clap(this.ctx, this.masterGain, this.noiseBuffer),  // 2
      null, // 3: Sub Bass (Task 4)
      null, // 4: Chord Pad (Task 4)
      null, // 5: Atmosphere (Task 5)
      null, // 6: Arpeggio (Task 5)
      null, // 7: Lead (Task 5)
      null, // 8: Stab (Task 4)
      null, // 9: Shimmer (Task 5)
    ];
```

**Step 5: Verify percussion in browser**

Open console:
```javascript
import('./audio.js').then(m => {
  window.e = new m.AudioEngine();
  e.init();
  e.toggle(0); // kick
  setTimeout(() => e.toggle(1), 2000); // add hats
  setTimeout(() => e.toggle(2), 4000); // add clap
});
```
Expected: kick starts immediately, hi-hats layer in at 2s, claps at 4s. All in sync. Sidechain ducking audible.

**Step 6: Commit**

```bash
git add audio.js
git commit -m "feat: kick, hi-hat, and clap percussion sounds"
```

---

### Task 4: Harmonic Foundation — Sub Bass, Chord Pad, Deep Stab

**Files:**
- Modify: `audio.js` (add 3 sound classes, update `sounds` array)

**Step 1: Add SubBass class**

```javascript
class SubBass {
  constructor(ctx, output) {
    this.ctx = ctx;
    this.output = output;
    // Pattern: A1 for bars 1-3, E2 for bar 4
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
```

**Step 2: Add ChordPad class (continuous sound)**

```javascript
class ChordPad {
  constructor(ctx, output) {
    this.ctx = ctx;
    this.output = output;
    this.nodes = null;
    // Am7 chord: A3, C4, E4, G4
    this.freqs = [220, 261.63, 329.63, 392];
  }

  start() {
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.15, this.ctx.currentTime + 1.5);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1800;

    // LFO on filter for movement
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
      // Two detuned saws per note for warmth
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

  scheduleBeat() {} // continuous — no per-beat scheduling needed
}
```

**Step 3: Add DeepStab class**

```javascript
class DeepStab {
  constructor(ctx, output) {
    this.ctx = ctx;
    this.output = output;
    // Rhythmic hits on specific beats
    this.pattern = [0, 3, 7, 10, 12];
    // Am chord: A3, C4, E4
    this.freqs = [220, 261.63, 329.63];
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
```

**Step 4: Update `sounds` array in `init()`**

Replace the null entries for indices 3, 4, and 8:

```javascript
    this.sounds = [
      new Kick(this.ctx, this.masterGain, this),                // 0
      new HiHat(this.ctx, this.masterGain, this.noiseBuffer),   // 1
      new Clap(this.ctx, this.masterGain, this.noiseBuffer),    // 2
      new SubBass(this.ctx, this.sidechainGain),                // 3 — routes through sidechain
      new ChordPad(this.ctx, this.sidechainGain),               // 4 — routes through sidechain
      null, // 5: Atmosphere (Task 5)
      null, // 6: Arpeggio (Task 5)
      null, // 7: Lead (Task 5)
      new DeepStab(this.ctx, this.masterGain),                  // 8
      null, // 9: Shimmer (Task 5)
    ];
```

**Step 5: Verify in browser**

```javascript
import('./audio.js').then(m => {
  window.e = new m.AudioEngine();
  e.init();
  e.toggle(0); // kick
  e.toggle(3); // bass
  setTimeout(() => e.toggle(4), 3000); // pad fades in
  setTimeout(() => e.toggle(8), 5000); // stab hits
  setTimeout(() => e.toggle(4), 10000); // pad fades out
});
```
Expected: kick + bass in sync, pad fades in warmly over ~1.5s, stab adds rhythmic chord hits, pad fades out smoothly. Sidechain pumping audible on pad.

**Step 6: Commit**

```bash
git add audio.js
git commit -m "feat: sub bass, chord pad, and deep stab sounds"
```

---

### Task 5: Melodic & Atmospheric — Arpeggio, Pluck Lead, Atmosphere, Shimmer

**Files:**
- Modify: `audio.js` (add 4 sound classes, complete `sounds` array)

**Step 1: Add Arpeggio class**

```javascript
class Arpeggio {
  constructor(ctx, output) {
    this.ctx = ctx;
    this.output = output;
    this.notes = [220, 261.63, 329.63, 440]; // A3, C4, E4, A4

    // Dotted-eighth delay for rhythmic interest
    this.delay = ctx.createDelay();
    this.delay.delayTime.value = BEAT_DURATION * 0.75;
    this.feedback = ctx.createGain();
    this.feedback.gain.value = 0.35;
    this.wetGain = ctx.createGain();
    this.wetGain.gain.value = 0.3;

    this.delay.connect(this.feedback);
    this.feedback.connect(this.delay);
    this.delay.connect(this.wetGain);
    this.wetGain.connect(this.output);
  }

  scheduleBeat(time, beat) {
    const eighth = BEAT_DURATION / 2;
    const base = (beat * 2) % this.notes.length;
    this._pluck(time, this.notes[base]);
    this._pluck(time + eighth, this.notes[(base + 1) % this.notes.length]);
  }

  _pluck(time, freq) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.value = freq;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(4000, time);
    filter.frequency.exponentialRampToValueAtTime(500, time + 0.15);
    gain.gain.setValueAtTime(0.2, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.2);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.output); // dry
    gain.connect(this.delay);  // wet (into delay chain)
    osc.start(time);
    osc.stop(time + 0.2);
  }
}
```

**Step 2: Add PluckLead class**

```javascript
class PluckLead {
  constructor(ctx, output, reverb) {
    this.ctx = ctx;
    this.output = output;
    this.reverb = reverb;

    // 4-bar melody in A minor
    this.pattern = [
      { beat: 0, freq: 329.63, dur: 1.5 },   // E4
      { beat: 2, freq: 293.66, dur: 0.75 },   // D4
      { beat: 3, freq: 261.63, dur: 0.75 },   // C4
      { beat: 4, freq: 220, dur: 2 },          // A3
      { beat: 6, freq: 261.63, dur: 1 },       // C4
      { beat: 8, freq: 329.63, dur: 1 },       // E4
      { beat: 9, freq: 392, dur: 1 },          // G4
      { beat: 10, freq: 440, dur: 1.5 },       // A4
      { beat: 12, freq: 392, dur: 1 },         // G4
      { beat: 13, freq: 329.63, dur: 1 },      // E4
      { beat: 14, freq: 293.66, dur: 2 },      // D4
    ];

    // Simple delay
    this.delay = ctx.createDelay();
    this.delay.delayTime.value = BEAT_DURATION * 0.5;
    this.delayGain = ctx.createGain();
    this.delayGain.gain.value = 0.2;
    this.delay.connect(this.delayGain);
    this.delayGain.connect(this.output);
  }

  scheduleBeat(time, beat) {
    for (const note of this.pattern) {
      if (Math.floor(note.beat) === beat) {
        const offset = (note.beat - beat) * BEAT_DURATION;
        this._play(time + offset, note.freq, note.dur * BEAT_DURATION);
      }
    }
  }

  _play(time, freq, duration) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.value = freq;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3000, time);
    filter.frequency.exponentialRampToValueAtTime(800, time + duration * 0.8);
    gain.gain.setValueAtTime(0.18, time);
    gain.gain.setValueAtTime(0.18, time + duration * 0.6);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.output);
    gain.connect(this.delay);
    gain.connect(this.reverb);
    osc.start(time);
    osc.stop(time + duration + 0.1);
  }
}
```

**Step 3: Add Atmosphere class (continuous)**

```javascript
class Atmosphere {
  constructor(ctx, output, noiseBuffer) {
    this.ctx = ctx;
    this.output = output;
    this.noiseBuffer = noiseBuffer;
    this.nodes = null;
  }

  start() {
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1000;
    filter.Q.value = 0.5;

    // LFO sweeps the filter
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 800;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.12, this.ctx.currentTime + 2);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.output);
    source.start();

    this.nodes = { source, filter, gain, lfo, lfoGain };
  }

  stop() {
    if (!this.nodes) return;
    const { source, gain, lfo } = this.nodes;
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + 1.5);
    setTimeout(() => {
      try { source.stop(); } catch(e) {}
      try { lfo.stop(); } catch(e) {}
    }, 1700);
    this.nodes = null;
  }

  scheduleBeat() {}
}
```

**Step 4: Add Shimmer class (continuous)**

```javascript
class Shimmer {
  constructor(ctx, output, reverb) {
    this.ctx = ctx;
    this.output = output;
    this.reverb = reverb;
    this.nodes = null;
    // A5, C6, E6
    this.freqs = [880, 1046.5, 1318.5];
  }

  start() {
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.06, this.ctx.currentTime + 2);

    // Amplitude LFO for shimmer effect
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.3;
    lfoGain.gain.value = 0.03;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    lfo.start();

    const oscs = [];
    for (const freq of this.freqs) {
      for (const detune of [-8, 0, 8]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        osc.detune.value = detune;
        osc.connect(gain);
        osc.start();
        oscs.push(osc);
      }
    }

    gain.connect(this.reverb); // heavy reverb
    gain.connect(this.output); // small amount of dry

    this.nodes = { oscs, gain, lfo, lfoGain };
  }

  stop() {
    if (!this.nodes) return;
    const { oscs, gain, lfo } = this.nodes;
    const now = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + 2);
    setTimeout(() => {
      oscs.forEach(o => { try { o.stop(); } catch(e) {} });
      try { lfo.stop(); } catch(e) {}
    }, 2200);
    this.nodes = null;
  }

  scheduleBeat() {}
}
```

**Step 5: Complete the `sounds` array in `init()`**

```javascript
    this.sounds = [
      new Kick(this.ctx, this.masterGain, this),                    // 0
      new HiHat(this.ctx, this.masterGain, this.noiseBuffer),       // 1
      new Clap(this.ctx, this.masterGain, this.noiseBuffer),        // 2
      new SubBass(this.ctx, this.sidechainGain),                    // 3
      new ChordPad(this.ctx, this.sidechainGain),                   // 4
      new Atmosphere(this.ctx, this.sidechainGain, this.noiseBuffer), // 5
      new Arpeggio(this.ctx, this.sidechainGain),                   // 6
      new PluckLead(this.ctx, this.sidechainGain, this.reverb),     // 7
      new DeepStab(this.ctx, this.masterGain),                      // 8
      new Shimmer(this.ctx, this.sidechainGain, this.reverb),       // 9
    ];
```

**Step 6: Verify all 10 sounds in browser**

```javascript
import('./audio.js').then(m => {
  window.e = new m.AudioEngine();
  e.init();
  // Toggle each one on with 2-second gaps
  for (let i = 0; i < 10; i++) {
    setTimeout(() => { e.toggle(i); console.log('ON:', i); }, i * 2000);
  }
});
```
Expected: each sound layers in every 2 seconds. All harmonize in A minor. Sidechain pumping on pads/atmosphere. Continuous sounds (pad, atmosphere, shimmer) fade in smoothly.

**Step 7: Commit**

```bash
git add audio.js
git commit -m "feat: arpeggio, pluck lead, atmosphere, and shimmer — all 10 sounds complete"
```

---

### Task 6: Character UI + Click Wiring

**Files:**
- Modify: `style.css` (add character styles)
- Modify: `app.js` (create character DOM, click handlers, wire to audio)

**Step 1: Add character and layout styles to `style.css`**

Append to `style.css`:

```css
#bg-canvas {
  position: fixed;
  top: 0; left: 0;
  width: 100%; height: 100%;
  z-index: 0;
  pointer-events: none;
}

.title {
  font-size: 28px;
  font-weight: 300;
  letter-spacing: 8px;
  text-transform: uppercase;
  z-index: 1;
  opacity: 0.9;
}

.subtitle {
  font-size: 13px;
  letter-spacing: 3px;
  opacity: 0.4;
  z-index: 1;
  margin-bottom: 60px;
}

.characters {
  display: flex;
  gap: 24px;
  padding: 40px 20px;
  z-index: 1;
  flex-wrap: wrap;
  justify-content: center;
  max-width: 960px;
}

.character {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  transition: transform 0.3s ease;
  -webkit-tap-highlight-color: transparent;
}

.character:hover .orb {
  opacity: 0.45;
}

.orb {
  width: 70px;
  height: 70px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, var(--color), color-mix(in srgb, var(--color), #000 40%));
  opacity: 0.25;
  transition: all 0.3s ease;
  box-shadow: 0 0 20px transparent;
  animation: breathe 4s ease-in-out infinite;
  position: relative;
}

.orb::after {
  content: '';
  position: absolute;
  inset: -4px;
  border-radius: 50%;
  border: 1.5px solid var(--color);
  opacity: 0;
  transition: opacity 0.3s ease;
}

.character.active .orb {
  opacity: 1;
  box-shadow: 0 0 30px color-mix(in srgb, var(--color), transparent 50%),
              0 0 60px color-mix(in srgb, var(--color), transparent 70%);
  animation: none;
}

.character.active .orb::after {
  opacity: 0.4;
}

.character.active.beat .orb {
  transform: scale(1.15);
  transition: transform 0.08s ease-out;
}

.character:not(.beat) .orb {
  transition: transform 0.2s ease-out, opacity 0.3s ease, box-shadow 0.3s ease;
}

.label {
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 2px;
  opacity: 0.3;
  transition: opacity 0.3s ease;
  white-space: nowrap;
}

.character.active .label {
  opacity: 0.85;
}

@keyframes breathe {
  0%, 100% { transform: scale(1); opacity: 0.25; }
  50% { transform: scale(1.06); opacity: 0.35; }
}

@media (max-width: 700px) {
  .characters {
    max-width: 420px;
    gap: 16px;
  }
  .orb { width: 55px; height: 55px; }
  .title { font-size: 20px; letter-spacing: 5px; }
  .subtitle { margin-bottom: 40px; }
}
```

**Step 2: Implement `app.js`**

Replace `app.js` with:

```javascript
import { AudioEngine } from './audio.js';
import { CanvasBackground } from './visuals.js';

const CHARACTERS = [
  { name: 'Kick',       color: '#FF6B6B' },
  { name: 'Hi-Hats',    color: '#FFD93D' },
  { name: 'Clap',       color: '#FF8C42' },
  { name: 'Sub Bass',   color: '#6BCB77' },
  { name: 'Pad',        color: '#4D96FF' },
  { name: 'Atmosphere', color: '#9B72CF' },
  { name: 'Arpeggio',   color: '#4ECDC4' },
  { name: 'Lead',       color: '#FF6B9D' },
  { name: 'Stab',       color: '#C44DFF' },
  { name: 'Shimmer',    color: '#72DDF7' },
];

let engine = null;
let canvas = null;
let initialized = false;

function arcOffset(i, total) {
  const center = (total - 1) / 2;
  return Math.round(Math.pow((i - center) / center, 2) * 30);
}

function createCharacters() {
  const container = document.getElementById('characters');
  CHARACTERS.forEach((char, i) => {
    const el = document.createElement('div');
    el.className = 'character';
    el.dataset.index = i;
    el.style.setProperty('--color', char.color);
    el.style.transform = `translateY(${arcOffset(i, CHARACTERS.length)}px)`;

    el.innerHTML = `
      <div class="orb"></div>
      <span class="label">${char.name}</span>
    `;

    el.addEventListener('click', () => toggle(i, el));
    container.appendChild(el);
  });
}

async function toggle(index, el) {
  if (!initialized) {
    engine = new AudioEngine();
    await engine.init();
    canvas = new CanvasBackground(document.getElementById('bg-canvas'));
    canvas.start();

    engine.onBeat = (beat) => {
      canvas.onBeat(beat);
      document.querySelectorAll('.character.active').forEach(ch => {
        ch.classList.add('beat');
        setTimeout(() => ch.classList.remove('beat'), 100);
      });
    };

    initialized = true;
    document.querySelector('.subtitle').textContent = 'click characters to mix';
  }

  const isActive = engine.toggle(index);
  el.classList.toggle('active', isActive);

  if (isActive && canvas) {
    const rect = el.querySelector('.orb').getBoundingClientRect();
    canvas.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, CHARACTERS[index].color);
  }
}

createCharacters();
```

**Step 3: Verify UI works**

Reload page. Expect: 10 orbs in a gentle arc, dim with breathing animation. Click any orb — it should light up, start its sound, and show the glow. Click again to toggle off. Subtitle changes from "click to begin" to "click characters to mix" on first click. Multiple sounds play in sync.

**Step 4: Commit**

```bash
git add style.css app.js
git commit -m "feat: character UI with click-to-toggle wiring"
```

---

### Task 7: Canvas Background — Particles and Aurora

**Files:**
- Modify: `visuals.js`

**Step 1: Implement the full canvas background**

Replace `visuals.js` with:

```javascript
export class CanvasBackground {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.auroraOffset = 0;
    this.burstQueue = [];
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  start() {
    // Seed ambient particles
    for (let i = 0; i < 60; i++) {
      this.particles.push(this._createParticle());
    }
    this._loop();
  }

  _createParticle(x, y, color) {
    return {
      x: x ?? Math.random() * this.canvas.width,
      y: y ?? Math.random() * this.canvas.height,
      vx: (Math.random() - 0.5) * 0.3,
      vy: -(Math.random() * 0.5 + 0.1),
      radius: Math.random() * 2 + 0.5,
      opacity: Math.random() * 0.4 + 0.1,
      color: color || '#ffffff',
      life: 1,
      decay: color ? 0.01 + Math.random() * 0.01 : 0, // burst particles decay, ambient don't
    };
  }

  burst(x, y, color) {
    for (let i = 0; i < 15; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 2 + 0.5;
      const p = this._createParticle(x, y, color);
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - 0.5;
      p.radius = Math.random() * 3 + 1;
      p.opacity = 0.7;
      this.particles.push(p);
    }
  }

  onBeat(beat) {
    // Subtle global pulse on bar downbeat (beat 0, 4, 8, 12)
    if (beat % 4 === 0) {
      this.auroraOffset += 0.3;
    }
  }

  _loop() {
    this._draw();
    requestAnimationFrame(() => this._loop());
  }

  _draw() {
    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;

    // Clear
    ctx.clearRect(0, 0, w, h);

    // Aurora gradient waves
    this.auroraOffset += 0.002;
    this._drawAurora(w, h);

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;

      if (p.decay > 0) {
        p.life -= p.decay;
        p.opacity *= 0.98;
      }

      // Wrap ambient particles, remove dead burst particles
      if (p.life <= 0 || p.opacity < 0.01) {
        if (p.decay > 0) {
          this.particles.splice(i, 1);
        } else {
          // Reset ambient particle
          p.x = Math.random() * w;
          p.y = h + 10;
          p.opacity = Math.random() * 0.4 + 0.1;
        }
        continue;
      }

      if (p.y < -10) {
        if (p.decay === 0) {
          p.y = h + 10;
          p.x = Math.random() * w;
        }
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.opacity * p.life;
      ctx.fill();
    }

    ctx.globalAlpha = 1;
  }

  _drawAurora(w, h) {
    const { ctx } = this;
    const t = this.auroraOffset;

    // Two soft aurora bands
    for (let band = 0; band < 2; band++) {
      ctx.beginPath();
      ctx.moveTo(0, h);

      const yBase = h * (0.4 + band * 0.2);
      for (let x = 0; x <= w; x += 10) {
        const y = yBase + Math.sin(x * 0.003 + t + band * 2) * 60
                        + Math.sin(x * 0.007 + t * 1.3) * 30;
        ctx.lineTo(x, y);
      }

      ctx.lineTo(w, h);
      ctx.closePath();

      const colors = band === 0
        ? ['rgba(77, 150, 255, 0.03)', 'rgba(155, 114, 207, 0.01)']
        : ['rgba(78, 205, 196, 0.02)', 'rgba(114, 221, 247, 0.005)'];

      const grad = ctx.createLinearGradient(0, yBase - 80, 0, h);
      grad.addColorStop(0, colors[0]);
      grad.addColorStop(1, colors[1]);
      ctx.fillStyle = grad;
      ctx.fill();
    }
  }
}
```

**Step 2: Verify canvas background**

Reload page. Expect: subtle floating particles drifting upward, faint aurora-like gradient waves in the background. When you click a character, a burst of colored particles emits from the orb. On bar downbeats, aurora shifts slightly.

**Step 3: Commit**

```bash
git add visuals.js
git commit -m "feat: canvas background with particles and aurora effects"
```

---

### Task 8: Beat-Sync Visuals + Polish

**Files:**
- Modify: `style.css` (minor tweaks)
- Modify: `index.html` (add favicon meta)

**Step 1: Add smooth beat-sync transition and title animation to `style.css`**

Add to the end of `style.css`:

```css
/* First-load fade in */
.characters {
  animation: fadeInUp 1s ease-out;
}

.title {
  animation: fadeInUp 0.8s ease-out;
}

.subtitle {
  animation: fadeInUp 0.8s ease-out 0.1s both;
}

@keyframes fadeInUp {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
}

/* Ensure character arc offset is preserved during hover */
.character {
  transform: translateY(var(--arc-offset, 0px));
}

.character:hover {
  transform: translateY(calc(var(--arc-offset, 0px) - 4px)) !important;
}
```

**Step 2: Update character transform in `app.js`**

In `app.js`, in the `createCharacters` function, change:
```javascript
el.style.transform = `translateY(${arcOffset(i, CHARACTERS.length)}px)`;
```
to:
```javascript
el.style.setProperty('--arc-offset', `${arcOffset(i, CHARACTERS.length)}px`);
```

**Step 3: Verify full experience**

Reload page. Full end-to-end test:
1. Page loads with fade-in animation
2. 10 dim orbs with breathing animation, arranged in gentle arc
3. Floating particles and aurora in background
4. Click any orb — audio starts, orb glows, particle burst
5. Click multiple orbs — all sounds in sync, sidechain pumping on pads
6. Active orbs pulse on beat
7. Click active orb — sound stops, orb dims
8. Try all 10 at once — should sound like a full melodic house track
9. Resize window — responsive layout, 2 rows on narrow screens

**Step 4: Commit**

```bash
git add style.css app.js index.html
git commit -m "feat: beat-sync visuals, animations, and polish — v1 complete"
```

---

## Summary

| Task | What it builds | Key file |
|------|---------------|----------|
| 1 | Project scaffold | all 5 files |
| 2 | Audio engine core (scheduling, sidechain) | `audio.js` |
| 3 | Kick, hi-hat, clap | `audio.js` |
| 4 | Sub bass, chord pad, deep stab | `audio.js` |
| 5 | Arpeggio, pluck lead, atmosphere, shimmer | `audio.js` |
| 6 | Character DOM + CSS + click wiring | `app.js`, `style.css` |
| 7 | Canvas particles + aurora background | `visuals.js` |
| 8 | Beat-sync visuals + polish | `style.css`, `app.js` |
