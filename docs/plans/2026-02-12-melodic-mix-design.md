# Melodic Mix — Design Document

## Overview

A web-based music mixer game inspired by Incredibox, themed around melodic house music in the style of Lane 8. 10 characters, each representing a unique synthesized sound, all in A minor at 122 BPM. Click to toggle sounds on/off — any combination sounds good together.

## Sound Design

**Key:** A minor | **Tempo:** 122 BPM | **Loop length:** 4 bars (~7.87s)

All sounds synthesized via Web Audio API — no audio files.

| # | Name | Synthesis | Role |
|---|------|-----------|------|
| 1 | Kick | Sine wave with pitch envelope (150→50Hz), exponential decay | Four-on-the-floor foundation |
| 2 | Hi-Hats | White noise → high-pass filter (~8kHz), short envelope | 16th-note groove with accent variation |
| 3 | Clap | Noise burst → band-pass (~1kHz), layered with short delay | Beats 2 & 4 |
| 4 | Sub Bass | Sine/triangle oscillator, simple A2/E2 pattern | Warm low-end |
| 5 | Chord Pad | Detuned saws → low-pass filter, long attack/release, Am7 voicing | Lush harmonic bed |
| 6 | Atmosphere | Filtered noise + slow LFO modulation | Ambient texture, vinyl-crackle feel |
| 7 | Arpeggio | Pluck synth (A-C-E-A pattern) + dotted-eighth delay | Rhythmic melodic interest |
| 8 | Pluck Lead | Saw wave, fast decay, melodic phrase + reverb/delay | Main melody |
| 9 | Deep Stab | Filtered square wave chord, rhythmic hits | Harmonic punctuation |
| 10 | Shimmer | High detuned oscillators + heavy reverb | Ethereal upper-frequency sparkle |

## Visual Design

**Color palette** (Lane 8 album art inspired):
- Background: deep navy-to-purple gradient (#0a0a1a → #1a0a2e)
- Each character gets a unique hue: soft teal, warm amber, rose pink, lavender, etc.

**Canvas background layer:**
- Floating particles drifting upward (dust in stage lights)
- Soft aurora-like gradient waves shifting over time
- Subtle burst effect when characters are toggled

**Character entities (DOM layer):**
- 10 abstract glowing orbs arranged in a gentle arc
- Each has a unique color and label (e.g., "Kick", "Arpeggio")
- Inactive: dim, slow breathing pulse
- Active: scales up, bright glow, outer ring pulses on beat, soft particle trail
- Responsive: reflows to 2 rows on narrow screens

## Technical Architecture

**Stack:** Vanilla HTML/CSS/JS with ES modules, zero dependencies.

**Files:**
```
melodic-mix/
├── index.html      — structure, character DOM, module entry point
├── style.css       — layout, character styles, animations, responsiveness
├── audio.js        — Web Audio API engine: scheduling, synthesis, all 10 sound definitions
├── visuals.js      — Canvas background: particles, aurora gradients, burst effects
└── app.js          — main controller: click handlers, state, coordinates audio + visuals
```

**Audio engine:**
- Single AudioContext created on first user click (browser autoplay policy)
- Each sound is a class with start() and stop() methods
- Master clock via AudioContext.currentTime keeps all loops in sync
- 4-bar loops scheduled with lookahead to prevent glitches
- Sounds quantize to next beat when toggled
- Master gain node for overall volume

**State:** Simple array of 10 booleans. Click toggles boolean → start/stop sound → update DOM classes.

**Beat sync:** Audio engine emits "beat" callback each quarter note. Characters pulse via CSS class toggle. Canvas particles burst on bar 1.

**Interaction:** Click to toggle. Each character has one dedicated sound.

## Approach

Hybrid rendering — DOM for character layout and interaction, Canvas for atmospheric background effects. Best of both: easy click handling and rich dreamy visuals.

## Scope (v1)

- 10 characters with toggle interaction
- All sounds synthesized in-browser
- Dreamy atmospheric visuals
- No recording, sharing, or volume controls
