// The club unlock cutscene: fade to black, the doors burst open on a packed dance floor (everyone in silhouette),
// the camera sweeps over the crowd, the lights hit, the silhouettes are revealed, and "LE CLUB IS OPEN" lands.
import { startClubMusic, stopClubMusic, riser } from '../audio.js';
import { CLUB } from '../world/club.js';

const { cx, cz } = CLUB;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// t (seconds), camera position and look target, field of view. Smoothly eased between keys.
const KEYS = [
  { t: 0, pos: [cx, 3.2, cz + 16], look: [cx, 2.2, cz - 2], fov: 70 },      // from the doorway
  { t: 2.4, pos: [cx - 5, 1.9, cz + 8], look: [cx, 2.4, cz - 6], fov: 62 },  // pushing into the crowd
  { t: 4.8, pos: [cx + 9, 3.6, cz + 3], look: [cx - 1, 2, cz - 5], fov: 58 }, // sweeping across the floor
  { t: 7.0, pos: [cx + 2, 5.8, cz + 6], look: [cx, 1.6, cz - 3], fov: 66 },   // rising over the dance floor
  { t: 9.2, pos: [cx, 1.5, cz + 2.5], look: [cx, 3.1, cz - 14], fov: 56 },    // low, toward the DJ
  { t: 11, pos: [cx, 1.7, cz + 1.5], look: [cx, 3.3, cz - 14], fov: 54 },     // hold
];

/** Plays the cutscene. onDone runs after the fade back to the street. Skippable with a click, Space or Escape. */
export async function playClubIntro({ town, onDone }) {
  const ui = document.getElementById('ui');
  const overlay = document.createElement('div');
  overlay.className = 'cine';
  overlay.innerHTML = `<div class="cine-fade"></div><div class="cine-bars"></div><div class="cine-text"></div><button class="cine-skip">Skip ⏭</button>`;
  ui.appendChild(overlay);
  const fade = overlay.querySelector('.cine-fade'), text = overlay.querySelector('.cine-text');
  const say = (html) => { text.innerHTML = html; text.classList.remove('show'); void text.offsetWidth; text.classList.add('show'); };
  let finished = false, skipped = false;

  const black = (on, ms = 500) => { fade.style.transition = `opacity ${ms}ms`; fade.style.opacity = on ? 1 : 0; return sleep(ms); };
  await black(true, 450);
  town.setMode('cinematic');
  town.enterZone('club');
  town.setClubSilhouettes(true); // everyone is a dark shape until the lights hit
  riser(3.2);
  await sleep(200);
  await black(false, 700);
  say('<small>You earned it.</small>');

  const finish = async () => {
    if (finished) return;
    finished = true;
    window.removeEventListener('keydown', onKey);
    await black(true, 600);
    stopClubMusic(0.5);
    town.stopCinematic();
    town.setClubSilhouettes(false);
    town.enterZone('street');
    town.setMode('play');
    await black(false, 700);
    overlay.remove();
    onDone?.();
  };
  const onKey = (e) => { if (['Escape', ' ', 'Enter'].includes(e.key)) { skipped = true; finish(); } };
  window.addEventListener('keydown', onKey);
  overlay.querySelector('.cine-skip').addEventListener('click', () => { skipped = true; finish(); });

  let revealed = false, started = false;
  town.startCinematic(KEYS, {
    onTick: (t) => {
      if (!started && t > 3.1) { started = true; startClubMusic(); } // the beat drops as the camera hits the floor
      if (!revealed && t > 3.6) { revealed = true; town.setClubSilhouettes(false); say('<b>LE CLUB</b><small>IS OPEN</small>'); }
      if (t > 8.3 && !text.dataset.last) { text.dataset.last = '1'; say('<small>Dancers. DJ. The best-rated people in Paris.</small><b>Walk in when you are ready.</b>'); }
    },
    onDone: () => { if (!skipped) finish(); },
  });
}
