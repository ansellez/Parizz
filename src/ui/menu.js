// Main menu overlay (the street slowly orbits behind it).
import { openGlossary } from './gloss.js';
import { openSettings } from './settings.js';
import { openHistory, openPlaybook, openCharms } from './records.js';
import { bestScore } from '../game/history.js';
import { equippedCharm } from '../game/charms.js';

export function createMenu({ onPlay, onWardrobe, onReset, onDev, onHow }) {
  const root = document.createElement('div');
  root.className = 'menu';
  root.innerHTML = `
    <div class="card">
      <h1>Pa<span>rizz</span> 🥐</h1>
      <p>Wander the streets, talk to new people, and see who clicks. Play it smooth, play it funny, or just be yourself.</p>
      <div class="stack">
        <button class="btn mint big" id="m-play">▶ Play</button>
        <button class="btn pink" id="m-ward">👗 Wardrobe</button>
        ${onDev ? '<button class="btn purple" id="m-dev">🛠 Dev</button>' : ''}
        <button class="btn white" id="m-how">How to play</button>
        <button class="btn white" id="m-set">⚙ Settings</button>
        <button class="btn white" id="m-words">📖 Game words</button>
        <div class="menu-trio">
          <button class="btn white" id="m-hist">🏆 History</button>
          <button class="btn white" id="m-book">📘 Playbook</button>
          <button class="btn white" id="m-charm">✨ Charms</button>
        </div>
      </div>
      <p class="menu-best" id="m-best"></p>
      <small>Looks don't give rizz. Vibes do. ✨</small>
      <button class="linkbtn" id="m-reset">Reset save</button>
    </div>`;
  document.getElementById('ui').appendChild(root);
  const $ = (s) => root.querySelector(s);
  $('#m-play').addEventListener('click', onPlay);
  $('#m-ward').addEventListener('click', onWardrobe);
  $('#m-dev')?.addEventListener('click', onDev);
  $('#m-set').addEventListener('click', openSettings);
  $('#m-words').addEventListener('click', openGlossary);
  $('#m-hist').addEventListener('click', openHistory);
  $('#m-book').addEventListener('click', openPlaybook);
  $('#m-charm').addEventListener('click', () => openCharms({ onChange: refresh }));
  const refresh = () => { const c = equippedCharm(); $('#m-best').textContent = `Best score: ${bestScore()} pts${c ? ` · Charm: ${c.icon} ${c.name}` : ''}`; };
  refresh();
  $('#m-how').addEventListener('click', () => onHow?.());
  $('#m-reset').addEventListener('click', () => {
    if (confirm('Delete your avatar, people, texts, days and progress?')) onReset();
  });
  return { show(v) { root.style.display = v ? '' : 'none'; if (v) refresh(); } };
}
