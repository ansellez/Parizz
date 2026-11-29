// Glossary helpers: underline local slang in text, list the words, and show the full "Local words" window.
import data from '../data/glossary.json';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const entries = data.groups.flatMap((g) => g.entries.map((e) => ({ ...e, group: g.name })));
const byKey = new Map(entries.map((e) => [e.term.toLowerCase(), e]));
// Longest phrases first so "main character" beats shorter terms; letter lookarounds stop "mid" matching "midnight".
const re = new RegExp(
  `(?<![\\p{L}\\p{N}])(${[...entries].sort((a, b) => b.term.length - a.term.length).map((e) => escRe(e.term)).join('|')})(?![\\p{L}\\p{N}])`,
  'giu',
);

/** Escape text and underline glossary terms. Matched entries are added to the `found` Map. */
export function annotate(text, found) {
  return esc(text).replace(re, (m) => {
    const e = byKey.get(m.toLowerCase());
    if (!e) return m;
    found?.set(e.term, e);
    return `<span class="gl" title="${esc(e.meaning)}">${m}</span>`;
  });
}

/** A small "Local words" box listing every term found on screen (works on touch, no hover needed). */
export function glossBox(found) {
  if (!found.size) return '';
  const items = [...found.values()].map((e) => `<div><b>${esc(e.term)}</b> = ${esc(e.meaning)}</div>`).join('');
  return `<div class="gloss-box"><span class="gb-title">💡 Game words</span>${items}</div>`;
}

/** Full-screen list of all words, with search. */
export function openGlossary() {
  if (document.querySelector('.modal.glossary')) return;
  const m = document.createElement('div');
  m.className = 'modal glossary';
  const render = (q) => data.groups
    .map((g) => {
      const rows = g.entries.filter((e) => !q || (e.term + ' ' + e.meaning).toLowerCase().includes(q));
      return rows.length
        ? `<h3>${esc(g.name)}</h3>${rows.map((e) => `<div class="gl-row"><b>${esc(e.term)}</b><span>${esc(e.meaning)}</span></div>`).join('')}`
        : '';
    })
    .join('') || '<p>No matches.</p>';
  m.innerHTML = `
    <div class="card" style="text-align:left;max-width:560px;width:calc(100% - 24px)">
      <h2 style="margin-top:0">📖 Game words</h2>
      <p style="margin:0 0 8px;font-weight:700">Words you might not know. Underlined words in chats show their meaning when you hover over them.</p>
      <input type="search" placeholder="Search words…" class="gl-search" />
      <div class="gl-list">${render('')}</div>
      <div class="row"><button class="btn mint">Close</button></div>
    </div>`;
  const list = m.querySelector('.gl-list');
  m.querySelector('input').addEventListener('input', (e) => { list.innerHTML = render(e.target.value.trim().toLowerCase()); });
  m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('.row button')) m.remove(); });
  document.getElementById('ui').appendChild(m);
  m.querySelector('input').focus();
}
