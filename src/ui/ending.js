// Phase 3: the ending. Your partners and their quirks, the rank reveal, the hidden Ansel Lim ending for the top rank,
// and the end-of-run debrief. The hidden ending is a short, cartoonish scene: nothing graphic is ever shown.
import { renderPortrait } from '../avatar/thumbs.js';
import { lookFor, anselLook } from '../avatar/npc.js';
import { ARCHETYPES } from '../game/convos/index.js';
import { RANKS } from '../game/ranks.js';
import { buildEnding, epilogueFor, quirkLine, lookingWord, ANSEL_QUOTE, anselOutcome } from '../game/ending.js';
import { earnCharm, equipCharm, getCharms, CHARMS } from '../game/charms.js';
import { addRun } from '../game/history.js';
import { getRun } from '../game/run.js';
import { getSettings } from '../game/settings.js';
import { playbookRows, lessonOfDay, skillShort } from '../game/skills.js';
import { esc } from './gloss.js';
import { sfx, riser } from '../audio.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ui = () => document.getElementById('ui');
const clamp01 = (x) => Math.max(0, Math.min(1, x));

/** Show a card and wait for one of its buttons (data-a). Resolves with that button's value. */
function ask(html, cls = '') {
  return new Promise((resolve) => {
    const m = document.createElement('div');
    m.className = 'modal ending-modal ' + cls;
    m.innerHTML = `<div class="card ending-card">${html}</div>`;
    m.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-a]');
      if (!b) return;
      m.remove();
      resolve(b.dataset.a);
    });
    ui().appendChild(m);
  });
}

/** Animate over `ms` milliseconds, calling fn(0..1) every frame. */
function animate(ms, fn) {
  return new Promise((resolve) => {
    const t0 = performance.now();
    const step = (now) => {
      const u = clamp01((now - t0) / ms);
      fn(u);
      if (u < 1) requestAnimationFrame(step); else resolve();
    };
    requestAnimationFrame(step);
  });
}

// ---------------------------------------------------------------- the partners
async function partnerScenes({ ending, pool }) {
  if (!ending.partners.length) {
    await ask(`<h2>No partners this time</h2><p>Nobody became your partner, and that is okay. You now know what the juggling feels like, and every run teaches you something.</p><button class="btn mint big" data-a="next">Next →</button>`);
    return;
  }
  for (const [i, p] of ending.partners.entries()) {
    const person = pool.people.find((x) => x.id === p.id);
    const arch = person ? ARCHETYPES[person.archetype] : null;
    const img = person ? renderPortrait(lookFor(person), { focus: 'head', expr: 'happy', px: 160 }) : '';
    await ask(`
      <div class="partner-scene">
        ${img ? `<img alt="" src="${img}">` : ''}
        <div class="ps-kicker">Partner ${i + 1} of ${ending.partners.length}</div>
        <h2>${esc(p.name)}</h2>
        <div class="ps-sub">your ${esc(p.word)} · ⭐ ${p.rating}${arch ? ' · ' + esc(arch.title) : ''}</div>
        <p>${esc(p.name)} ${esc(quirkLine(person, p.rating)).replace(/(?<![.”])$/, '.')}</p>
        <button class="btn mint big" data-a="next">${i === ending.partners.length - 1 ? 'See your rank →' : 'Next →'}</button>
      </div>`, 'scene');
  }
}

// ---------------------------------------------------------------- the rank
async function rankReveal(ending) {
  sfx('rank');
  const ladder = RANKS.slice().reverse().map((r) => `<div class="rung ${ending.points >= r.min ? 'reached' : ''} ${r.name === ending.rank.name ? 'you' : ''}"><span>${esc(r.name)}</span><small>${r.min}+</small></div>`).join('');
  await ask(`
    <div class="rank-reveal">
      <div class="rr-kicker">Your rank</div>
      <h1>${esc(ending.rank.name)}</h1>
      <div class="rr-points">${ending.points} points from ${ending.partners.length} partner${ending.partners.length === 1 ? '' : 's'}</div>
      <div class="rank-ladder">${ladder}</div>
      <p>${esc(epilogueFor(ending.rank))}</p>
      <button class="btn mint big" data-a="next">Continue →</button>
    </div>`, 'scene');
}

// ---------------------------------------------------------------- Ansel Lim (the hidden ending)
function dialogueBox() {
  const box = document.createElement('div');
  box.className = 'ansel-box';
  box.innerHTML = `<div class="ab-name">Ansel Lim</div><p class="ab-line"></p><div class="ab-opts"></div>`;
  ui().appendChild(box);
  const lineEl = box.querySelector('.ab-line'), opts = box.querySelector('.ab-opts');
  const say = async (text, { quote = false } = {}) => {
    lineEl.className = 'ab-line' + (quote ? ' quote' : '');
    opts.innerHTML = '';
    let skip = false;
    const onSkip = () => { skip = true; };
    box.addEventListener('click', onSkip);
    lineEl.textContent = '';
    for (let i = 1; i <= text.length && !skip; i++) { lineEl.textContent = text.slice(0, i); await sleep(quote ? 14 : 22); }
    lineEl.textContent = text;
    box.removeEventListener('click', onSkip);
    await new Promise((resolve) => {
      opts.innerHTML = `<button class="btn mint">Continue ▸</button>`;
      opts.firstElementChild.addEventListener('click', (e) => { e.stopPropagation(); resolve(); }, { once: true });
    });
    opts.innerHTML = '';
  };
  const choose = (labels) => new Promise((resolve) => {
    opts.innerHTML = labels.map((l, i) => `<button class="btn ${i ? 'pink' : 'white'} choice-btn" data-i="${i}">${esc(l)}</button>`).join('');
    opts.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) resolve(Number(b.dataset.i)); }, { once: true });
  });
  return { say, choose, set: (t) => { lineEl.className = 'ab-line'; lineEl.textContent = t; opts.innerHTML = ''; }, remove: () => box.remove() };
}

async function anselScene({ town, playerName, lookingFor }) {
  if (town.zone !== 'street') town.enterZone('street');
  const P = town.player;
  const spot = town.anchors.plaza?.[0] ?? { x: 0, z: 10 };
  const X = spot.x, Z = spot.z;
  P.pos.set(X, 0, Z); P.yaw = 0;
  town.cineShowPlayer = true;
  town.setTimeOfDay(0.97, true);
  P.avatar.setExpression('neutral');
  const A = town.spawnAnsel(anselLook(), { x: X, z: Z + 3.2 });
  A.e.avatar.setPose('neutral');

  // the sky opens: look up, a beam of light, a figure falls and lands
  riser(2.4);
  let dropped = false, landed = false;
  await new Promise((resolve) => {
    town.startCinematic([
      { t: 0, pos: [X + 4, 1.7, Z - 5], look: [X, 26, Z + 3], fov: 62 },
      { t: 4.4, pos: [X + 4, 1.7, Z - 5], look: [X, 12, Z + 3], fov: 62 },
      { t: 6.4, pos: [X + 2.8, 1.9, Z - 1.8], look: [X, 1.6, Z + 2.8], fov: 50 },
      { t: 8.6, pos: [X + 1.7, 1.7, Z - 0.9], look: [X - 0.1, 1.5, Z + 3.0], fov: 44 },
    ], {
      onTick: (t) => {
        A.glow(clamp01(t / 2.3) * (t > 6.2 ? clamp01(1 - (t - 6.2) / 1.2) * 0.8 + 0.2 : 1));
        if (t >= 2.3) {
          if (!dropped) { dropped = true; sfx('drop'); }
          const u = clamp01((t - 2.3) / 2.1);
          A.e.pos.y = 70 * (1 - u * u);
        }
        if (t >= 4.4 && !landed) { landed = true; A.e.pos.y = 0; A.e.avatar.setPose('open'); P.avatar.setExpression('shocked', 6); }
      },
      onDone: resolve,
    });
  });

  const box = dialogueBox();
  await box.say(`Hello, ${playerName}. I am Ansel Lim.`);
  await box.say('You reached the top. You read people, you plan, you juggle. Before you go, hear something no rank can tell you.');
  await box.say(ANSEL_QUOTE, { quote: true });
  await box.say('So tell me, and be honest. Who is all of this for?');
  const word = lookingWord(lookingFor);
  const pick = await box.choose([`The ${word}. The more I win, the more I am worth.`, 'Me. I am building a skill, and the score is only feedback.']);
  const out = anselOutcome(pick === 1 ? 'self' : 'others');

  if (out.id === 'self') {
    A.e.avatar.setExpression('happy', 8);
    await box.say('Good. That is the whole game. Take this.');
    box.remove();
    town.setHalo(true);
    P.avatar.setExpression('happy', 8);
    sfx('halo');
    await sleep(1800);
    A.e.avatar.setPose('neutral');
    await animate(2600, (u) => { A.e.pos.y = 70 * u * u; A.glow(1 - u * 0.6); }); // he rises back into the sky
    A.remove();
    const isNew = earnCharm('halo');
    if (!getCharms().equipped) equipCharm('halo');
    await ask(`
      <div class="epilogue calm">
        <div class="charm-big">😇</div>
        <h2>The Halo</h2>
        <p>You walk home through a quiet Paris. The score fades, and the skill stays. Every awkward moment was just practice.</p>
        <p class="charm-note">${isNew ? 'You earned a charm: ' : 'Charm: '}<b>${esc(CHARMS.halo.name)}</b>. ${esc(CHARMS.halo.desc)}</p>
        <button class="btn mint big" data-a="next">Continue →</button>
      </div>`, 'scene calm');
  } else {
    box.set('Wrong answer.');
    await sleep(1300);
    // he pulls out a (cartoon) knife where you can see it
    box.set('Ansel Lim pulls out a knife.');
    town.attachKnife(A.e);
    town.startCinematic([ // close on Ansel and the knife
      { t: 0, pos: [X + 3.4, 1.6, Z + 1.6], look: [X, 1.2, Z + 2.4], fov: 44 },
      { t: 99, pos: [X + 3.4, 1.6, Z + 1.6], look: [X, 1.2, Z + 2.4], fov: 44 },
    ]);
    A.e.avatar.setExpression('smirk', 8);
    sfx('pop');
    await sleep(1900);
    box.remove();
    town.startCinematic([ // side-on, so you can see him stab you
      { t: 0, pos: [X + 4.4, 1.3, Z + 1.0], look: [X, 1.2, Z + 0.8], fov: 38 },
      { t: 99, pos: [X + 4.4, 1.3, Z + 1.0], look: [X, 1.2, Z + 0.8], fov: 38 },
    ]);
    // he lunges and stabs you: a clear hit, with a comic burst and a shake. No blood, and it cuts to black.
    const home = A.e.pos.z;
    await animate(260, (u) => { A.e.pos.z = home - (home - (Z + 0.95)) * u; });
    sfx('stab');
    P.avatar.setExpression('shocked', 6);
    document.body.classList.add('shake');
    setTimeout(() => document.body.classList.remove('shake'), 600);
    const flashEl = document.createElement('div');
    flashEl.className = 'stab-burst';
    flashEl.innerHTML = '<div class="star"></div><div class="star in"></div><span>STAB!</span>';
    ui().appendChild(flashEl);
    await animate(380, (u) => { P.pos.z = Z - 0.55 * u; P.avatar.group.rotation.x = -0.5 * u; }); // you reel backwards
    await sleep(1700);
    const black = document.createElement('div');
    black.className = 'fade-black';
    ui().appendChild(black);
    await sleep(100);
    black.classList.add('on');
    await sleep(1100);
    flashEl.remove();
    P.pos.z = Z; P.avatar.group.rotation.x = 0;
    A.remove();
    black.innerHTML = '<div class="skill-issue">SKILL ISSUE</div>';
    await sleep(2200);
    black.classList.remove('on'); // fade the black away so the card below is visible and clickable
    await sleep(1000);
    black.remove();
    const isNew = earnCharm('bandage');
    if (!getCharms().equipped) equipCharm('bandage');
    await ask(`
      <div class="epilogue">
        <div class="charm-big">🩹</div>
        <h2>Skill issue</h2>
        <p>Ansel Lim dusts off his hands. "Rejection is feedback on technique. Go and try again."</p>
        <p class="charm-note">${isNew ? 'You earned a charm: ' : 'Charm: '}<b>${esc(CHARMS.bandage.name)}</b>. ${esc(CHARMS.bandage.desc)}</p>
        <button class="btn mint big" data-a="next">Continue →</button>
      </div>`, 'scene');
  }
  town.cineShowPlayer = false;
  town.stopCinematic();
  town.setHalo(false);
  town.setMode('paused');
  return out;
}

// ---------------------------------------------------------------- the debrief
function skillTable() {
  const plain = getSettings().plainOnly;
  const rows = playbookRows(getRun().skills).filter((r) => r.n > 0);
  if (!rows.length) return '<p class="small">No chat replies were recorded this run.</p>';
  return `<div class="debrief-skills">${rows.map((r) => `<div class="pb-row"><span class="pb-icon">${r.icon}</span><div class="pb-main"><b>${esc(skillShort(r.tone, plain))}</b></div><div class="pb-rec">${r.rate}% great<small>${r.n} used · ${r.ick} cringe</small></div></div>`).join('')}</div>`;
}

async function debrief({ ending, run, isBest, real, outcome }) {
  const plain = getSettings().plainOnly;
  const lesson = lessonOfDay(run.skills || {}, plain);
  return ask(`
    <div class="debrief">
      <h2>Run report 📋</h2>
      <div class="day-list">
        <div class="day-row"><b>Rank</b><span>${esc(ending.rank.name)} · ${ending.points} pts${isBest ? ' · new best! 🏆' : ''}</span></div>
        <div class="day-row"><b>Street</b><span>${run.approaches} approaches · ${run.numbers} numbers · best streak ${run.bestStreak}</span></div>
        <div class="day-row"><b>Partners</b><span>${ending.partners.length ? ending.partners.map((p) => esc(p.name)).join(', ') : 'none'}</span></div>
        ${outcome ? `<div class="day-row"><b>Hidden ending</b><span>${outcome.id === 'self' ? '😇 You chose yourself' : '🩹 Skill issue'}</span></div>` : ''}
      </div>
      <h3>How your skills went</h3>
      ${skillTable()}
      ${lesson ? `<p class="lesson">💡 ${esc(lesson)}</p>` : ''}
      ${real ? '' : '<p class="small">(Prototype run: not saved to your history.)</p>'}
      <div class="row"><button class="btn mint" data-a="again">Play again</button><button class="btn pink" data-a="history">🏆 History</button><button class="btn white" data-a="menu">Menu</button></div>
    </div>`, 'scene');
}

/**
 * Play the whole ending. partners: [{ id, name, gender, rating }]. real = a full run (saved to history).
 * Resolves with 'again' | 'history' | 'menu'.
 */
export async function playEnding({ town, player, pool, partners, points, real = true }) {
  const ending = buildEnding({ partners, points });
  await partnerScenes({ ending, pool });
  await rankReveal(ending);
  let outcome = null;
  if (ending.hidden) outcome = await anselScene({ town, playerName: player.name, lookingFor: player.lookingFor });
  const run = { ...getRun() };
  let isBest = false;
  if (real) {
    isBest = addRun({
      rank: ending.rank.name, points, partners: partners.map((p) => ({ name: p.name, rating: p.rating, gender: p.gender })),
      streetPoints: run.points, approaches: run.approaches, numbers: run.numbers, bestStreak: run.bestStreak,
      ending: outcome ? outcome.ending : 'normal', skills: run.skills || {},
    }).isBest;
  }
  return debrief({ ending, run, isBest, real, outcome });
}
