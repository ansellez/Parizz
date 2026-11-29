// Phase 2 planner: a card per person with Interest and Trust, three actions a day (text, date, ask, let go),
// and the end-of-day fade, find-out drama and final tally.
import { ARCHETYPES } from '../game/convos/index.js';
import { ACTIVITIES, FITS, askBeat, ASK_REPLY, DRAMA } from '../game/convos/dates.js';
import { createDate } from '../game/date.js';
import { askThreshold, fadePerDay, partnerWord, DAYS, SLOTS } from '../game/phase2.js';
import { rateTone, outcomeFor, TONE_INFO } from '../game/scoring.js';
import { personTaste } from '../game/people.js';
import { rankFor } from '../game/ranks.js';
import { getRel, saveRels } from '../game/relations.js';
import { getSettings } from '../game/settings.js';
import { pickTextRef, textView, answerText } from '../game/texts.js';
import { pick } from '../game/rng.js';
import { renderPortrait } from '../avatar/thumbs.js';
import { lookFor } from '../avatar/npc.js';
import { esc } from './gloss.js';
import { flash } from './toast.js';
import { vibeFor } from '../game/approach.js';
import { showCoach, hideCoach } from './coach.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const portraits = new Map();
const portrait = (person, expr = 'neutral') => {
  const key = person.id + expr;
  if (!portraits.has(key)) portraits.set(key, renderPortrait(lookFor(person), { focus: 'head', expr, px: 96 }));
  return portraits.get(key);
};
const hints = () => getSettings().easy;
const toneIcon = (t) => (hints() ? `<span class="tone" title="${TONE_INFO[t].label}">${TONE_INFO[t].icon}</span>` : '');

/** A small modal conversation: they speak, you pick, they react. */
function scene({ person, title, first, step, onDone, world = null }) {
  const m = document.createElement('div');
  m.className = 'modal dscene-modal' + (world ? ' in-world' : '');
  m.innerHTML = `
    <div class="card dscene">
      <div class="chat-head"><img alt="" src="${portrait(person)}"><div class="names">${esc(title)}<small>${esc(person.name)}</small></div></div>
      <div class="chat-log"></div><div class="choices"></div>
    </div>`;
  document.getElementById('ui').appendChild(m);
  const log = m.querySelector('.chat-log'), choicesEl = m.querySelector('.choices'), img = m.querySelector('img');
  const bubble = (cls, who, text) => {
    const b = document.createElement('div');
    b.className = 'bubble ' + cls;
    b.innerHTML = (who ? `<span class="who">${esc(who)}</span>` : '') + esc(text);
    log.appendChild(b); log.scrollTop = log.scrollHeight;
    return b;
  };
  const show = (view) => {
    choicesEl.innerHTML = view.choices.map((c, i) => `<button class="choice" data-i="${i}">${toneIcon(c.tone) || `<span class="num">${i + 1}.</span>`}<span>${esc(c.text)}</span></button>`).join('');
    choicesEl.querySelectorAll('.choice').forEach((b) => b.addEventListener('click', () => pickIt(Number(b.dataset.i))));
  };
  let busy = false;
  async function pickIt(i) {
    if (busy) return;
    busy = true;
    choicesEl.innerHTML = '';
    const res = step(i);
    bubble('me', 'You', res.mine);
    await sleep(600);
    if (res.expr) img.src = portrait(person, res.expr);
    if (world) { world.match.setExpression(res.expr || 'neutral', 4); if (res.outcome === 'ICK') world.match.setPose('crossed'); else if (res.outcome === 'W') world.match.setPose('open'); else world.match.setPose('neutral'); }
    const b = bubble('them', person.name, res.reply);
    if (res.badge) b.insertAdjacentHTML('beforeend', `<span class="verdict ${res.outcome || 'W'}">${res.badge}</span>`);
    if (res.coach) showCoach(res.coach, { said: res.mine, title: title });
    await sleep(700);
    if (res.next) { bubble('them', person.name, res.next.line); show(res.next); busy = false; }
    else {
      choicesEl.innerHTML = `<div class="result"><p>${esc(res.summary || '')}</p><button class="btn mint" id="sc-done">Continue</button></div>`;
      choicesEl.querySelector('#sc-done').addEventListener('click', () => { hideCoach(); m.remove(); onDone(); });
    }
  }
  bubble('them', person.name, first.line);
  show(first);
}

export function openDating({ pool, player, p2, onExit, world = null }) {
  const root = document.createElement('div');
  root.className = 'dating';
  document.getElementById('ui').appendChild(root);
  const personOf = (id) => pool.people.find((p) => p.id === id);
  const dots = () => '●'.repeat(p2.slots) + '○'.repeat(SLOTS - p2.slots);

  function render() {
    const rank = rankFor(p2.points());
    root.innerHTML = `
      <div class="dating-head">
        <b>💘 Phase 2 · Day ${Math.min(p2.day, DAYS)} of ${DAYS}</b>
        <span class="pill">Actions today <span class="dots">${dots()}</span></span>
        <span class="pill">Partners ${p2.partners().length} · Points ${p2.points()} · ${esc(rank.name)}</span>
        <span class="grow"></span>
        <button class="btn purple" id="d-end">🌙 End day</button>
      </div>
      <p class="dating-sub">Spend your actions where they count. Anyone you don't contact fades, and higher ratings fade faster.</p>
      <div class="dgrid">${p2.candidates().map(card).join('')}</div>`;
    root.querySelector('#d-end').onclick = confirmEnd;
    root.querySelectorAll('[data-act]').forEach((b) => (b.onclick = () => act(b.dataset.act, b.dataset.id)));
  }

  function card(c) {
    const p = personOf(c.id);
    const arch = ARCHETYPES[p.archetype];
    const gone = c.status === 'gone', partner = c.status === 'partner';
    const mood = c.interest >= 70 ? 'happy' : c.interest <= 25 ? 'cringe' : 'neutral';
    const thr = askThreshold(c.rating);
    const noSlots = p2.slots <= 0;
    const status = gone ? `💔 ${esc(c.reason)}` : partner ? `💍 Your ${partnerWord(c.gender)}` : 'Dating';
    const likes = hints() ? `<small class="notes">Likes: ${FITS[p.archetype].like.map((a) => ACTIVITIES[a].icon).join(' ')}</small>` : '';
    return `
      <div class="dcard ${gone ? 'gone' : ''} ${partner ? 'partner' : ''}">
        <div class="dc-top"><img alt="" src="${portrait(p, gone ? 'cringe' : mood)}">
          <div class="dc-name"><b>${esc(c.name)}</b> <span class="rating">⭐ ${c.rating}</span><small>${esc(arch.tagline)}</small><small class="notes">Told you about: ${esc(p.quirks.fav)}</small>${likes}</div>
          <span class="badge">${status}</span></div>
        ${gone ? '' : `
        <div class="bars">
          <label>Interest <span class="bar"><i style="width:${c.interest}%"></i></span><b>${c.interest}</b></label>
          <label>Trust <span class="bar t"><i style="width:${c.trust}%"></i></span><b>${c.trust}</b></label>
        </div>
        <div class="warn">${c.contacted ? '✔ Contacted today' : `⚠ Fades −${Math.round(fadePerDay(c.rating) * (partner ? 1.3 : 1))}/day if ignored`}</div>
        <div class="acts">
          <button class="btn white" data-act="text" data-id="${c.id}" ${noSlots ? 'disabled' : ''}>💬 Text</button>
          <button class="btn white" data-act="date" data-id="${c.id}" ${noSlots ? 'disabled' : ''}>🍷 Date</button>
          ${partner ? '' : `<button class="btn pink" data-act="ask" data-id="${c.id}" ${noSlots || !p2.canAsk(c) ? 'disabled' : ''} title="Needs Interest and Trust of ${thr}">💍 Ask (${thr})</button>`}
          <button class="btn white" data-act="letgo" data-id="${c.id}">✋ Let go</button>
        </div>`}
      </div>`;
  }

  // ---------------------------------------------------------------- actions
  function act(kind, id) {
    const c = p2.get(id), person = personOf(id);
    if (kind === 'letgo') {
      if (confirm(`Let ${person.name} go? This can't be undone.`)) { p2.letGo(id, 'you let them go'); render(); }
      return;
    }
    if (p2.slots <= 0) return;
    if (kind === 'text') return doText(c, person);
    if (kind === 'date') return pickActivity(c, person);
    if (kind === 'ask') return doAsk(c, person);
  }

  function doText(c, person) {
    p2.spend();
    const rel = getRel(person.id);
    rel.rapport = c.interest;
    const ref = pickTextRef(person, rel, Math.random, { allowInvite: false });
    const view = textView(person, rel, ref, player.name);
    let chosen = null;
    scene({
      person, title: 'Texting', first: view,
      step: (i) => {
        chosen = view.choices[i];
        const res = answerText({ person, rel, choice: chosen, choices: view.choices, plainOnly: getSettings().plainOnly });
        const after = p2.textResult(c.id, res.outcome);
        rel.thread.push({ from: 'me', text: res.text, day: p2.day }, { from: 'them', text: res.reply, day: p2.day });
        if (!rel.textSeen.includes(ref.id)) rel.textSeen.push(ref.id);
        saveRels();
        return { mine: res.text, reply: res.reply, expr: res.outcome === 'W' ? 'happy' : res.outcome === 'ICK' ? 'cringe' : 'neutral', outcome: res.outcome, coach: res.coach, badge: res.outcome === 'W' ? 'W RIZZ ✨' : res.outcome === 'ICK' ? 'ICK 😬' : 'Mid 😐', summary: `Interest ${after.interest} · Trust ${after.trust}` };
      },
      onDone: render,
    });
  }

  function pickActivity(c, person) {
    const m = document.createElement('div');
    m.className = 'modal';
    const likes = FITS[person.archetype];
    m.innerHTML = `
      <div class="card" style="max-width:520px;width:calc(100% - 24px);text-align:left">
        <h2 style="margin-top:0">Where do you take ${esc(person.name)}?</h2>
        <p style="margin:0 0 8px;font-weight:700">Think about what you know about them. The right place pays off, and the wrong one costs you.</p>
        <div class="acts-grid">${Object.entries(ACTIVITIES).map(([id, a]) => `<button class="btn white" data-a="${id}">${a.icon} ${esc(a.name)}${hints() && likes.like.includes(id) ? ' 👍' : ''}</button>`).join('')}</div>
        <div class="row"><button class="btn white" data-a="">Cancel</button></div>
      </div>`;
    m.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b && e.target !== m) return;
      const a = b?.dataset.a;
      m.remove();
      if (a) doDate(c, person, a);
    });
    document.getElementById('ui').appendChild(m);
  }

  async function doDate(c, person, activityId) {
    if (!p2.spend()) return;
    const weather = world?.weatherFor?.(p2.day) ?? 'cloudy';
    const date = createDate({ person, activityId, playerName: player.name, interest: c.interest, weather, vibe: vibeFor(person, p2.day), plainOnly: getSettings().plainOnly });
    // go on the date for real: walk to the place with them in the 3D city, then talk there
    let avatars = null;
    if (world) {
      root.style.display = 'none';
      avatars = await world.begin(person, activityId, date.activity, weather);
    }
    scene({
      person, title: `${date.activity.icon} ${date.activity.name}`, first: date.current(), world: avatars,
      step: (i) => {
        const res = date.choose(i);
        const next = date.advance();
        let summary = '';
        if (!next) {
          const s = date.summary();
          const after = p2.dateResult(c.id, s.dInterest, s.dTrust);
          const fitNote = s.fit > 0 ? `👍 ${person.name} loved the choice of place.` : s.fit < 0 ? `👎 Not really ${person.name}'s kind of place.` : 'A fine choice of place.';
          summary = `${fitNote}${s.remembered ? ' You remembered what they told you. 🧠' : ''} Interest ${after.interest} · Trust ${after.trust}`;
        }
        return { mine: res.text, reply: res.reply, expr: res.expr, outcome: res.outcome, coach: res.coach, badge: res.outcome === 'W' ? 'W RIZZ ✨' : res.outcome === 'ICK' ? 'ICK 😬' : '', next, summary };
      },
      onDone: async () => {
        if (world) { await world.end(); root.style.display = ''; }
        render();
      },
    });
  }

  function doAsk(c, person) {
    p2.spend();
    const beat = askBeat();
    const view = { line: beat.line, choices: beat.choices.map((x) => ({ ...x })) };
    const taste = personTaste(person);
    scene({
      person, title: `Ask ${person.name} out`, first: view,
      step: (i) => {
        const choice = view.choices[i];
        const outcome = outcomeFor(rateTone(taste, choice.tone, choice.q, c.interest));
        const thr = askThreshold(c.rating);
        const ok = outcome === 'W' || (outcome === 'OK' && c.interest >= thr + 10);
        let summary, reply;
        if (ok) {
          p2.makePartner(c.id);
          reply = pick(ASK_REPLY.yes);
          summary = `💍 ${person.name} is now your ${partnerWord(c.gender)}! +${c.rating} points`;
          flash('💍 ' + partnerWord(c.gender).toUpperCase() + '!', 'win');
        } else {
          p2.change(c.id, outcome === 'ICK' ? -12 : -4, 0);
          reply = pick(outcome === 'ICK' ? ["That was a bit much. I'm not ready for that."] : ASK_REPLY.no);
          summary = 'Not yet. Keep building Interest and Trust, and try again.';
        }
        return { mine: choice.text, reply, expr: ok ? 'happy' : 'cringe', outcome: ok ? 'W' : outcome, badge: ok ? '💍' : '', summary };
      },
      onDone: render,
    });
  }

  // ---------------------------------------------------------------- end of day
  function confirmEnd() {
    const m = document.createElement('div');
    m.className = 'modal';
    const idle = p2.candidates().filter((c) => c.status !== 'gone' && !c.contacted);
    m.innerHTML = `
      <div class="card" style="max-width:440px;text-align:center">
        <div style="font-size:2.4rem">🌙</div>
        <h2 style="margin:0 0 6px">End day ${p2.day}?</h2>
        <p style="font-weight:700;margin:0">${idle.length ? `${idle.map((c) => esc(c.name)).join(', ')} ${idle.length > 1 ? 'will' : 'will'} fade because you haven't contacted ${idle.length > 1 ? 'them' : 'them'} today.` : 'Everyone has heard from you today.'}${p2.slots ? ` You still have ${p2.slots} action${p2.slots > 1 ? 's' : ''} left.` : ''}</p>
        <div class="row"><button class="btn white" data-a="no">Not yet</button><button class="btn purple" data-a="yes">End day</button></div>
      </div>`;
    m.addEventListener('click', (e) => {
      const a = e.target.closest('button')?.dataset.a;
      if (!a) return;
      m.remove();
      if (a === 'yes') finishDay();
    });
    document.getElementById('ui').appendChild(m);
  }

  function finishDay() {
    const res = p2.endDay();
    const lines = res.fades.map((f) => `${esc(personOf(f.id).name)} −${f.amount}${f.gone ? ' and drifted away 💔' : ''}`);
    const m = document.createElement('div');
    m.className = 'modal';
    m.innerHTML = `
      <div class="card" style="max-width:440px;text-align:left">
        <h2 style="margin-top:0;text-align:center">☀ Morning${res.finished ? '' : `, day ${p2.day}`}</h2>
        <div class="day-list">${lines.length ? lines.map((l) => `<div class="day-row">${l}</div>`).join('') : '<div class="day-row">Nobody faded. Nice juggling.</div>'}</div>
        <div class="row"><button class="btn mint">Continue</button></div>
      </div>`;
    m.querySelector('button').onclick = () => {
      m.remove();
      if (res.drama) return drama(res.drama, res.finished);
      if (res.finished) return results();
      render();
    };
    document.getElementById('ui').appendChild(m);
  }

  function drama(d, finished) {
    const person = personOf(d.id);
    const view = { line: DRAMA.line, choices: DRAMA.choices.map((x) => ({ ...x })) };
    scene({
      person, title: '💥 Someone found out', first: view,
      step: (i) => {
        const choice = view.choices[i];
        const res = p2.resolveDrama(choice.key, { boldTaste: personTaste(person).bold });
        return {
          mine: choice.text, reply: pick(res.stays ? DRAMA.stay : DRAMA.leave), expr: res.stays ? 'neutral' : 'cringe',
          outcome: res.stays ? 'OK' : 'ICK', badge: res.stays ? 'She stays' : 'She leaves 💔',
          summary: res.stays ? `${person.name} stays, but trust took a hit.` : `${person.name} is gone.`,
        };
      },
      onDone: () => (p2.finished ? results() : render()),
    });
  }

  function results() {
    const partners = p2.partners();
    const rank = rankFor(p2.points());
    const m = document.createElement('div');
    m.className = 'modal';
    m.innerHTML = `
      <div class="card" style="max-width:480px;width:calc(100% - 24px);text-align:left">
        <h2 style="margin-top:0;text-align:center">Phase 2 complete</h2>
        <div class="day-list">${partners.length ? partners.map((c) => `<div class="day-row"><b>${esc(c.name)}</b><span>${partnerWord(c.gender)} · ⭐ ${c.rating}</span></div>`).join('') : '<div class="day-row">No partners this time.</div>'}</div>
        <p style="font-weight:900;font-size:1.2rem;text-align:center;margin:12px 0 2px">${p2.points()} points · ${esc(rank.name)}</p>
        <div class="row"><button class="btn mint big" data-a="ending">See your ending →</button></div>
      </div>`;
    m.addEventListener('click', (e) => {
      const a = e.target.closest('button')?.dataset.a;
      if (!a) return;
      m.remove(); root.remove();
      onExit(a, { partners: partners.map((c) => ({ id: c.id, name: c.name, gender: c.gender, rating: c.rating })), points: p2.points() });
    });
    document.getElementById('ui').appendChild(m);
  }

  render();
  return { close: () => root.remove() };
}
