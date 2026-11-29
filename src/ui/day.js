// End-of-day summary card.
import { esc } from './gloss.js';
import { lessonOfDay } from '../game/skills.js';
import { getSettings } from '../game/settings.js';

/** log: [{ name, tier, gotNumber, setMeetup }] for today's conversations. */
export function showDaySummary({ day, log, last = false, skills = null, onNext }) {
  const lesson = skills ? lessonOfDay(skills, getSettings().plainOnly) : null;
  const m = document.createElement('div');
  m.className = 'modal day-modal';
  const rows = log.length
    ? log.map((l) => `<div class="day-row"><b>${esc(l.name)}</b><span>${l.gotNumber ? '📱 got their number' : l.setMeetup ? '💌 plan for tomorrow' : l.tier === 'connect' ? '💛 really clicked' : l.tier === 'friend' ? '🙂 friendly' : '😬 awkward'}</span></div>`).join('')
    : `<p style="font-weight:700;opacity:.7">You didn't talk to anyone today.${last ? '' : ' Tomorrow is a fresh start.'}</p>`;
  m.innerHTML = `
    <div class="card" style="max-width:440px;width:calc(100% - 24px);text-align:left">
      <div style="font-size:2.6rem;text-align:center">🌙</div>
      <h2 style="text-align:center;margin:0 0 8px">Day ${day} is over</h2>
      <div class="day-list">${rows}</div>
      ${lesson ? `<p class="lesson">💡 Today's lesson: ${esc(lesson)}</p>` : ''}
      <p style="font-weight:700;margin:10px 0 0">${last ? 'That was the last day on the street. Time to see who you built something with.' : 'Tomorrow the street fills with a new crowd. Some faces will be new, and some people will remember you.'}</p>
      <div class="row"><button class="btn mint big">${last ? 'See your results →' : `Start day ${day + 1} ☀`}</button></div>
    </div>`;
  m.querySelector('button').addEventListener('click', () => { m.remove(); onNext(); });
  document.getElementById('ui').appendChild(m);
}
