// Dev tools: shortcuts for testing, kept out of the main menu. Everything here calls into main.js through `api`.
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function openDev(api) {
  if (document.querySelector('.modal.dev')) return;
  const m = document.createElement('div');
  m.className = 'modal dev';
  const btn = (id, label, title = '') => `<button class="btn white tiny" data-d="${id}" title="${esc(title)}">${label}</button>`;
  const section = (name, body) => `<h3>${name}</h3><div class="dev-row">${body}</div>`;
  const st = api.state();
  m.innerHTML = `
    <div class="card records dev-card">
      <h2 style="margin-top:0">🛠 Dev tools</h2>
      <p class="small">Shortcuts for testing. These start the game if it is not running yet. Most of them close this window.</p>
      ${section('Jump to', [
        btn('phase2', '💘 Phase 2 (dating)', 'The dating prototype with random candidates. Dates play out in the city.'),
        btn('club', '🎉 Nightclub', 'Gives you 300 points (club and performers unlocked) and walks you inside'),
        btn('clubIntro', '🎬 Club unlock cutscene'),
        btn('endGod', '👑 Ending: Rizz God (hidden Ansel Lim ending)'),
        btn('endLocal', '🏁 Ending: low rank'),
        btn('tutorial', '❓ Tutorial'),
        btn('flashback', '💔 Flashback (secret)', 'The hidden easter egg: the scrunchie on the far riverbank at dusk'),
      ].join(''))}
      ${section('Score and confidence', [
        btn('pts50', '+50 points'), btn('pts150', '+150 points (opens the club)'), btn('pts300', '+300 points (unlocks the performers)'), btn('conf100', 'Confidence 100'), btn('conf10', 'Confidence 10'),
      ].join(''))}
      ${section('Days and time', [
        ...[1, 2, 3, 4].map((d) => btn('day' + d, 'Day ' + d)),
        btn('endDay', '🌙 End day now'), btn('freeze', st.freeze ? '⏸ Timer: paused (click to run)' : '⏱ Timer: running (click to pause)'),
      ].join(''))}
      <div class="dev-row"><label class="small">Time of day <input type="range" min="0" max="1" step="0.01" value="${st.tod}" data-slider="tod"></label></div>
      ${section('Weather', ['sunny', 'cloudy', 'rain', 'fog', 'snow'].map((w) => btn('w:' + w, w + (st.weather === w ? ' ✓' : ''))).join('') + btn('w:auto', 'auto (by day)'))}
      ${section('Unlocks', [
        btn('wardrobe', '👗 Unlock all wardrobe items'), btn('charms', '✨ Give both charms'), btn('ball', '🏀 Equip the Basketball'),
      ].join(''))}
      ${section('Save', btn('reset', '🗑 Reset save'))}
      <div class="row"><button class="btn mint" data-close>Close</button></div>
    </div>`;
  m.addEventListener('click', (e) => {
    if (e.target === m || e.target.closest('[data-close]')) return m.remove();
    const id = e.target.closest('[data-d]')?.dataset.d;
    if (!id) return;
    const keep = ['freeze'].includes(id) || id.startsWith('w:');
    api.run(id);
    if (keep) { m.remove(); openDev(api); } else m.remove();
  });
  m.addEventListener('input', (e) => {
    if (e.target.dataset.slider === 'tod') api.run('tod', Number(e.target.value));
  });
  document.getElementById('ui').appendChild(m);
}
