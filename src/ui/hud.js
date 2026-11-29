// In-world HUD: day and stats, phone, settings, wardrobe, end-day and the "Press E" prompt.
export function createHud({ onWardrobe, onMenu, onPrompt, onView, onWords, onSettings, onPhone, onEndDay, onHelp }) {
  const root = document.createElement('div');
  root.innerHTML = `
    <div class="hud-top">
      <div class="pill" id="hud-day"></div>
      <div class="pill" id="hud-stats" title="💪 Confidence (0-100): rises when you do well and falls when you are turned down. ⭐ Points: your street score. Reach 150 to open the club. 📱 Numbers collected."></div>
      <div class="grow"></div>
      <button class="btn white" id="hud-phone" title="Text your contacts (T)">📱 Phone<i class="dot" id="hud-dot" style="display:none"></i></button>
      <button class="btn white" id="hud-view" title="Switch camera (V)">👁 First person</button>
      <button class="btn white" id="hud-set" title="Camera sensitivity and more">⚙ Settings</button>
      <button class="btn white" id="hud-words" title="Words you may not know">📖 Words</button>
      <button class="btn white" id="hud-help" title="How the numbers and controls work">❓</button>
      <button class="btn pink" id="hud-ward">👗 Wardrobe</button>
      <button class="btn purple" id="hud-end" title="End the day and meet a new crowd tomorrow">🌙 End day</button>
      <button class="btn white" id="hud-menu">☰</button>
    </div>
    <div class="hint">Move: WASD or arrows · Run: Shift · Look: mouse (no cursor; middle-click shows it for buttons) · Camera: V · Talk: E · Phone: T</div>
    <div class="prompt" id="hud-prompt" style="display:none;pointer-events:auto;cursor:pointer"></div>`;
  document.getElementById('ui').appendChild(root);
  const $ = (s) => root.querySelector(s);
  $('#hud-ward').addEventListener('click', () => onWardrobe());
  $('#hud-view').addEventListener('click', () => onView());
  $('#hud-words').addEventListener('click', () => onWords());
  $('#hud-help').addEventListener('click', () => onHelp?.());
  $('#hud-set').addEventListener('click', () => onSettings());
  $('#hud-phone').addEventListener('click', () => onPhone());
  $('#hud-end').addEventListener('click', () => onEndDay());
  $('#hud-menu').addEventListener('click', () => onMenu());
  $('#hud-prompt').addEventListener('click', () => onPrompt());
  root.style.display = 'none';
  let weatherInfo = null;

  return {
    show(v) { root.style.display = v ? '' : 'none'; },
    setView(v) { $('#hud-view').textContent = v === 'first' ? '👁 Third person' : '👁 First person'; },
    /** day / total days, and how much of today's street time has passed (0..1). */
    setWeather(info) { weatherInfo = info; },
    setDay(day, total, frac, secondsLeft = 0) {
      const s = Math.max(0, Math.ceil(secondsLeft));
      const state = s <= 15 ? 'danger' : s <= 30 ? 'warn' : '';
      $('#hud-day').innerHTML = `${weatherInfo ? `<span title="Weather: ${weatherInfo.label}. It changes who is in the mood to talk and what works.">${weatherInfo.icon}</span>` : '☀'} Day ${day}/${total} <span class="timer ${state}">⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</span><span class="clock ${state}"><i style="width:${Math.round((1 - frac) * 100)}%"></i></span>`;
      $('#hud-end').classList.toggle('pulse', s <= 15);
    },
    setRun(run, clubAt, perfAt) {
      // always show your points; the second number is the next unlock (club at 150, performers at 300)
      const club = !run.clubOpen ? `⭐ ${run.points}/${clubAt} (club)` : !run.performersOpen ? `⭐ ${run.points}/${perfAt} 🎭 · 🎉 club open` : `⭐ ${run.points} · 🎉 club + 🎭 performers open`;
      $('#hud-stats').innerHTML = `<span id="hud-conf">💪 ${run.confidence}</span> · <span id="hud-pts">${club}</span> · <span id="hud-num">📱 ${run.numbers}</span>`;
    },
    setUnread(n) {
      const d = $('#hud-dot');
      d.style.display = n ? '' : 'none';
      d.textContent = n;
    },
    setPrompt(text) {
      const el = $('#hud-prompt');
      el.style.display = text ? '' : 'none';
      if (text) el.innerHTML = `<kbd>E</kbd>${text}`;
    },
  };
}
