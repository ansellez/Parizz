// The coaching card: a separate panel at the side of the screen (not inside the chat text) that explains why your last
// reply, opener or text worked or did not. It stays until your next reply replaces it or the chat ends.
import { esc } from './gloss.js';
import { getSettings } from '../game/settings.js';

let el = null;

export function hideCoach() { el?.remove(); el = null; }

/** coach: { verdict: 'W'|'OK'|'ICK', skill, reasons[], better }. said: what you said (shown briefly at the top). */
export function showCoach(c, { said = '', title = '' } = {}) {
  if (!c || !getSettings().coach) return hideCoach();
  hideCoach();
  const head = c.verdict === 'W' ? '✅ Why that worked' : c.verdict === 'OK' ? '😐 Why that was just okay' : '⚠️ Why that did not work';
  el = document.createElement('aside');
  el.className = 'coach-card ' + c.verdict;
  el.innerHTML = `
    <button class="cc-x" aria-label="Close">×</button>
    <div class="cc-head">${title ? `<small>${esc(title)}</small>` : ''}<b>${head}</b></div>
    ${said ? `<div class="cc-said">You said: “${esc(said.length > 90 ? said.slice(0, 88) + '…' : said)}”</div>` : ''}
    <div class="cc-skill">Skill used: <b>${esc(c.skill)}</b></div>
    <ul>${c.reasons.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
    ${c.better ? `<div class="cc-next">💡 Next time, <b>${esc(c.better.toLowerCase())}</b> would have landed better here.</div>` : ''}`;
  el.querySelector('.cc-x').addEventListener('click', hideCoach);
  document.getElementById('ui').appendChild(el);
}
