// Phone: text the people whose numbers you have. They text first some mornings, remember your last chat,
// and may agree to meet you tomorrow.
import { ARCHETYPES } from '../game/convos/index.js';
import { TONE_INFO } from '../game/scoring.js';
import { getSettings } from '../game/settings.js';
import { getRel, saveRels } from '../game/relations.js';
import { pickTextRef, textView, answerText, applyTextResult } from '../game/texts.js';
import { renderPortrait } from '../avatar/thumbs.js';
import { lookFor } from '../avatar/npc.js';
import { esc } from './gloss.js';
import { flash } from './toast.js';
import { showCoach, hideCoach } from './coach.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let open = null;

export function unreadCount(pool) {
  return pool.people.filter((p) => getRel(p.id).number && getRel(p.id).awaiting).length;
}

/** onChange fires whenever something changes that the HUD/town should refresh (badges, plans). */
export function openPhone({ pool, player, day, onChange, onClose, startWith }) {
  if (open) return;
  const root = document.createElement('div');
  root.className = 'modal phone-modal';
  root.innerHTML = '<div class="phone"><div class="phone-head"></div><div class="phone-body"></div></div>';
  document.getElementById('ui').appendChild(root);
  open = root;
  const head = root.querySelector('.phone-head');
  const body = root.querySelector('.phone-body');
  const close = () => { hideCoach(); root.remove(); open = null; window.removeEventListener('keydown', onKey); onChange?.(); onClose?.(); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  window.addEventListener('keydown', onKey);
  root.addEventListener('click', (e) => { if (e.target === root) close(); });

  const contacts = () => pool.people.filter((p) => getRel(p.id).number);

  // ---------------------------------------------------------------- contact list
  function list() {
    head.innerHTML = `<b>📱 Messages</b><button class="x" aria-label="Close">✕</button>`;
    head.querySelector('.x').onclick = close;
    const cs = contacts();
    if (!cs.length) {
      body.innerHTML = `<div class="empty">No contacts yet.<br>Chat with someone and ask for their number at the end. People only share it if the vibe is right.</div>`;
      return;
    }
    cs.sort((a, b) => (getRel(b.id).awaiting ? 1 : 0) - (getRel(a.id).awaiting ? 1 : 0));
    body.innerHTML = '<div class="contacts"></div>';
    const wrap = body.querySelector('.contacts');
    for (const p of cs) {
      const rel = getRel(p.id);
      const last = rel.thread[rel.thread.length - 1];
      const plan = rel.meetup && rel.meetup.day > day ? `<span class="plan">💌 Tomorrow, ${esc(rel.meetup.place)}</span>` : '';
      const b = document.createElement('button');
      b.className = 'contact';
      b.innerHTML = `<img alt="" src="${renderPortrait(lookFor(p), { focus: 'head', px: 80 })}">
        <span class="ct"><b>${esc(p.name)}</b><small>${esc(ARCHETYPES[p.archetype].title)}</small>
        <em>${last ? esc(last.text.slice(0, 48)) + (last.text.length > 48 ? '…' : '') : 'No messages yet'}</em>${plan}</span>
        ${rel.awaiting ? '<i class="dot">1</i>' : ''}`;
      b.onclick = () => thread(p);
      wrap.appendChild(b);
    }
  }

  // ---------------------------------------------------------------- one conversation
  function thread(p) {
    const rel = getRel(p.id);
    const arch = ARCHETYPES[p.archetype];
    head.innerHTML = `<button class="back" aria-label="Back">‹</button><img alt="" src="${renderPortrait(lookFor(p), { focus: 'head', px: 64 })}"><b>${esc(p.name)}</b><small>${esc(arch.tagline)}</small><button class="x" aria-label="Close">✕</button>`;
    head.querySelector('.back').onclick = list;
    head.querySelector('.x').onclick = close;
    body.innerHTML = `<div class="msgs"></div><div class="reply"></div>`;
    const msgs = body.querySelector('.msgs');
    const reply = body.querySelector('.reply');
    const bottom = () => { msgs.scrollTop = msgs.scrollHeight; };

    const bubble = (from, text, newDay) => {
      msgs.querySelector('.empty')?.remove();
      if (newDay) msgs.insertAdjacentHTML('beforeend', `<div class="daymark">Day ${newDay}</div>`);
      const b = document.createElement('div');
      b.className = 'msg ' + (from === 'me' ? 'mine' : 'theirs');
      b.textContent = text;
      msgs.appendChild(b);
      bottom();
    };
    let lastDay = null;
    for (const m of rel.thread) { bubble(m.from, m.text, m.day !== lastDay ? m.day : 0); lastDay = m.day; }
    if (!rel.thread.length) msgs.innerHTML = `<div class="empty small">You have ${esc(p.name)}'s number. Say hello!</div>`;

    // ---- what can the player do right now?
    let currentChoices = null;
    const showChoices = (view, ref) => {
      currentChoices = view.choices;
      const hints = getSettings().easy;
      reply.innerHTML = view.choices.map((c, i) => `<button class="choice" data-i="${i}">${hints ? `<span class="tone" title="${TONE_INFO[c.tone].label}">${TONE_INFO[c.tone].icon}</span>` : ''}<span>${esc(c.text)}</span></button>`).join('');
      reply.querySelectorAll('.choice').forEach((b) => (b.onclick = () => answer(view.choices[Number(b.dataset.i)], ref)));
      bottom();
    };

    const startExchange = (ref) => {
      const view = textView(p, rel, ref, player.name);
      showChoices(view, ref);
    };

    async function answer(choice, ref) {
      reply.innerHTML = '<div class="typing">…</div>';
      const res = answerText({ person: p, rel, choice, choices: currentChoices, plainOnly: getSettings().plainOnly });
      showCoach(res.coach, { said: res.text, title: 'Your text' });
      const beatId = ref.id;
      applyTextResult(rel, beatId, res, day);
      rel.awaiting = null;
      bubble('me', res.text);
      await sleep(700);
      bubble('them', res.reply);
      if (res.outcome === 'W') flash('W RIZZ ✨', 'win');
      if (res.outcome === 'ICK') flash('ICK 😬', 'ick');
      if (res.planned) { msgs.insertAdjacentHTML('beforeend', `<div class="daymark">💌 Plan set: tomorrow, ${esc(res.place)}</div>`); bottom(); }
      saveRels();

      // First beat done? They follow up in the same chat (once per day), unless they've gone cold.
      const second = rel.textedDay === day && !rel._followed;
      if (second && res.outcome !== 'ICK') {
        rel._followed = day;
        await sleep(900);
        const nextRef = pickTextRef(p, rel, Math.random, { allowInvite: true, afterFirst: true });
        const view = textView(p, rel, nextRef, player.name);
        rel.thread.push({ from: 'them', text: view.line, day });
        rel.awaiting = { ref: nextRef };
        bubble('them', view.line);
        saveRels();
        showChoices(view, nextRef);
      } else {
        rel._followed = undefined;
        idle();
      }
      onChange?.();
    }

    function idle() {
      const doneToday = rel.textedDay === day;
      const cold = rel.coldUntil > day;
      reply.innerHTML = doneToday || cold
        ? `<div class="note">${cold ? `${esc(p.name)} seems a bit quiet. Give it a day.` : `You've texted ${esc(p.name)} today. They'll be back tomorrow.`}</div>`
        : `<button class="btn mint" id="send-hi">Send a message</button>`;
      reply.querySelector('#send-hi')?.addEventListener('click', async () => {
        const hello = `Hey ${p.name}, it's ${player.name}.`;
        rel.thread.push({ from: 'me', text: hello, day });
        bubble('me', hello);
        reply.innerHTML = '<div class="typing">…</div>';
        await sleep(800);
        const ref = pickTextRef(p, rel, Math.random, { allowInvite: false });
        const view = textView(p, rel, ref, player.name);
        rel.thread.push({ from: 'them', text: view.line, day });
        bubble('them', view.line);
        rel.awaiting = { ref };
        saveRels();
        showChoices(view, ref);
      });
    }

    if (rel.awaiting) {
      startExchange(rel.awaiting.ref);
      onChange?.();
    } else idle();
    bottom();
  }

  if (startWith) thread(pool.people.find((p) => p.id === startWith)); else list();
}

export const phoneOpen = () => !!open;
export function closePhone() { open?.remove(); open = null; }
