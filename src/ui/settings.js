// Settings window: camera sensitivity, invert look, and tone hints.
import { getSettings, setSetting } from '../game/settings.js';

import { stopClubMusic } from '../audio.js';

export function openSettings() {
  if (document.querySelector('.modal.settings')) return;
  const s = getSettings();
  const m = document.createElement('div');
  m.className = 'modal settings';
  m.innerHTML = `
    <div class="card" style="text-align:left;max-width:460px;width:calc(100% - 24px)">
      <h2 style="margin-top:0">⚙ Settings</h2>
      <label class="set-row">
        <span><b>Camera sensitivity</b><small>How far the camera turns when you move the mouse. Applies to first and third person.</small></span>
        <span class="slider"><input type="range" id="set-sens" min="0.2" max="3" step="0.05" value="${s.sensitivity}"><output>${s.sensitivity.toFixed(2)}×</output></span>
      </label>
      <label class="set-row">
        <span><b>Invert vertical look</b><small>Moving the mouse up looks down.</small></span>
        <input type="checkbox" id="set-inv" ${s.invertY ? 'checked' : ''}>
      </label>
      <label class="set-row">
        <span><b>Easy mode</b><small>Shows exact ratings, tone icons on replies (💛 sincere, 😄 banter, 😏 tease, 🔥 bold), extra hints, and slows the Phase 2 fade.</small></span>
        <input type="checkbox" id="set-easy" ${s.easy ? 'checked' : ''}>
      </label>
      <label class="set-row">
        <span><b>Sound</b><small>Music and sound effects. Turn off to mute everything.</small></span>
        <input type="checkbox" id="set-sound" ${s.sound ? 'checked' : ''}>
      </label>
      <label class="set-row">
        <span><b>Coaching after each reply</b><small>After every reply, a short explanation of why it worked (or did not) and what would have been better.</small></span>
        <input type="checkbox" id="set-coach" ${s.coach ? 'checked' : ''}>
      </label>
      <label class="set-row">
        <span><b>Plain English only</b><small>Lessons normally use real jargon (qualifying, neg, DHV) with the plain meaning beside it. Turn this on to see only the plain meaning.</small></span>
        <input type="checkbox" id="set-plain" ${s.plainOnly ? 'checked' : ''}>
      </label>
      <div class="row"><button class="btn mint">Done</button></div>
    </div>`;
  const out = m.querySelector('output');
  m.querySelector('#set-sens').addEventListener('input', (e) => { setSetting('sensitivity', e.target.value); out.textContent = Number(e.target.value).toFixed(2) + '×'; });
  m.querySelector('#set-inv').addEventListener('change', (e) => setSetting('invertY', e.target.checked));
  m.querySelector('#set-easy').addEventListener('change', (e) => setSetting('easy', e.target.checked));
  m.querySelector('#set-coach').addEventListener('change', (e) => setSetting('coach', e.target.checked));
  m.querySelector('#set-plain').addEventListener('change', (e) => setSetting('plainOnly', e.target.checked));
  m.querySelector('#set-sound').addEventListener('change', (e) => { setSetting('sound', e.target.checked); if (!e.target.checked) stopClubMusic(0.1); });
  m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('.row button')) m.remove(); });
  document.getElementById('ui').appendChild(m);
}
