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
    el.style.setProperty('--arc-offset', `${arcOffset(i, CHARACTERS.length)}px`);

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
