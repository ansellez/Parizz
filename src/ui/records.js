// Records and learning screens: run history cards, the Playbook, and the Charms slot.
import { esc } from './gloss.js';
import { getHistory } from '../game/history.js';
import { getRun } from '../game/run.js';
import { getSettings } from '../game/settings.js';
import { CHARMS, getCharms, equipCharm } from '../game/charms.js';
import { JARGON, playbookRows, addStats } from '../game/skills.js';

function modal(cls, html, onClose) {
  document.querySelector('.modal.' + cls)?.remove();
  const m = document.createElement('div');
  m.className = 'modal ' + cls;
  m.innerHTML = `<div class="card records">${html}<div class="row"><button class="btn mint" data-close>Close</button></div></div>`;
  m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-close]')) { m.remove(); onClose?.(); } });
  document.getElementById('ui').appendChild(m);
  return m;
}

const ENDING_TAG = { 'ansel-self': '😇 Chose yourself', 'ansel-others': '🩹 Skill issue', normal: '' };

/** The last 20 runs as cards. */
export function openHistory() {
  const h = getHistory();
  const cards = h.runs.map((r) => `
    <div class="run-card ${r.rank === 'Rizz God' ? 'god' : ''}">
      <div class="rc-top"><b>${esc(r.rank)}</b><span>${r.points} pts</span></div>
      <div class="rc-date">${new Date(r.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}${ENDING_TAG[r.ending] ? ' · ' + ENDING_TAG[r.ending] : ''}</div>
      <div class="rc-partners">${r.partners.length ? r.partners.map((p) => `<span class="chip">${esc(p.name)} ⭐${p.rating}</span>`).join('') : '<span class="chip dim">no partners</span>'}</div>
      <div class="rc-stats">${r.approaches} approaches · ${r.numbers} numbers · best streak ${r.bestStreak}</div>
    </div>`).join('');
  modal('history', `
    <h2 style="margin-top:0">🏆 Run history</h2>
    <p class="small">Best score: <b>${h.best}</b>. Your last ${h.runs.length ? h.runs.length : 20} runs. Each run starts fresh, but your Wardrobe unlocks and these records stay.</p>
    <div class="run-grid">${cards || '<p style="font-weight:700;opacity:.7">No finished runs yet. Finish all four street days and four dating days to get your first card.</p>'}</div>`);
}

/** Skills with your record, plus the jargon with plain meanings. */
export function openPlaybook() {
  const plain = getSettings().plainOnly;
  const all = {};
  addStats(all, getHistory().skills);
  addStats(all, getRun().skills);
  const rows = playbookRows(all).map((r) => `
    <div class="pb-row">
      <span class="pb-icon">${r.icon}</span>
      <div class="pb-main"><b>${esc(plain ? r.plain : r.name)}</b>${plain ? '' : `<span class="pb-plain"> · ${esc(r.plain)}</span>`}
        <div class="pb-tip">${esc(r.works || r.fails)}</div>
        ${r.works ? `<div class="pb-tip dim">${esc(r.fails)}</div>` : ''}</div>
      <div class="pb-rec">${r.n ? `${r.rate}% great<small>${r.n} used</small>` : '<small>not tried</small>'}</div>
    </div>`).join('');
  const words = plain ? '' : `<h3>Words you will hear</h3>${JARGON.map((j) => `<div class="gl-row"><b>${esc(j.term)}</b><span>${esc(j.plain)}</span></div>`).join('')}`;
  modal('playbook', `
    <h2 style="margin-top:0">📘 Playbook</h2>
    <p class="small">Every reply you pick is a real social skill. This shows how each one has gone for you, across all your runs.${plain ? ' (Plain English mode is on.)' : ''}</p>
    ${rows}${words}`);
}

/** The Charms slot: one equipped at a time. */
export function openCharms({ onChange } = {}) {
  const draw = () => {
    const st = getCharms();
    const html = `
      <h2 style="margin-top:0">✨ Charms</h2>
      <p class="small">One charm in your slot at a time. They are small boosts earned from endings, and they stay across runs.</p>
      <div class="charm-list">${Object.values(CHARMS).map((c) => {
        const own = st.owned.includes(c.id), on = st.equipped === c.id;
        return own
          ? `<div class="charm ${on ? 'on' : ''}"><span class="charm-icon">${c.icon}</span><div><b>${esc(c.name)}</b><div class="pb-tip">${esc(c.desc)}</div></div><button class="btn ${on ? 'white' : 'pink'} tiny" data-charm="${on ? '' : c.id}">${on ? 'Take off' : 'Equip'}</button></div>`
          : `<div class="charm locked"><span class="charm-icon">🔒</span><div><b>Hidden charm</b><div class="pb-tip">Something is waiting for whoever reaches the top.</div></div></div>`;
      }).join('')}</div>`;
    return html;
  };
  const m = modal('charms', draw());
  m.addEventListener('click', (e) => {
    const b = e.target.closest('[data-charm]');
    if (!b) return;
    equipCharm(b.dataset.charm || null);
    m.querySelector('.card').innerHTML = draw() + '<div class="row"><button class="btn mint" data-close>Close</button></div>';
    onChange?.();
  });
}

