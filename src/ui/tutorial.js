// The tutorial is played, not read: you walk up to a glowing person, approach them, and a small callout points at
// whatever matters right now (one ring, a few words). Skipping (✕, Esc, or opening the menu) removes everything it added.
import { hideCoach } from './coach.js';
import { getSettings } from '../game/settings.js';

const KEY = 'rizz.tutorial.v1';

export const tutorialSeen = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return true; } };

let active = null;
export const tutorialActive = () => !!active;
/** Stop the tutorial now (menu opened, day ended, etc.). */
export function stopTutorial() { active?.stop(); }
/** Events from the game: 'approachStart', 'opener' ({ outcome }), 'chatStart', 'replied'. */
export function notifyTutorial(name, data) { active?.notify(name, data); }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ui = () => document.getElementById('ui');
const GAP = 20;
const SIDES = { below: ['below', 'above'], above: ['above', 'below'], left: ['left', 'below', 'above'], right: ['right', 'below', 'above'] };

/**
 * One callout bubble plus one ring. show() points it at a selector (or floats it when there is none),
 * and it keeps following the target while it moves.
 */
function makeCallout(onSkip, onOk) {
  const tip = document.createElement('div'); tip.className = 'tut-tip';
  const ring = document.createElement('div'); ring.className = 'tut-ring';
  ui().append(ring, tip);
  let target = null, side = 'below', timer = null, ringOn = true;

  const place = () => {
    const el = target && document.querySelector(target);
    const r = el?.getBoundingClientRect();
    if (!r || !r.width) { // nothing to point at: float near the bottom middle
      ring.style.display = 'none';
      tip.dataset.side = 'free';
      tip.style.left = (innerWidth - tip.offsetWidth) / 2 + 'px';
      tip.style.top = innerHeight * 0.8 - tip.offsetHeight + 'px';
      return;
    }
    ring.style.display = ringOn ? '' : 'none';
    Object.assign(ring.style, { left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
    const w = tip.offsetWidth, h = tip.offsetHeight;
    const fits = { below: r.bottom + GAP + h < innerHeight - 6, above: r.top - GAP - h > 6, left: r.left - GAP - w > 6, right: r.right + GAP + w < innerWidth - 6 };
    const s = SIDES[side].find((k) => fits[k]) || 'free';
    tip.dataset.side = s;
    let x, y;
    if (s === 'below' || s === 'above') {
      x = Math.min(Math.max(r.left + r.width / 2 - w / 2, 8), innerWidth - w - 8);
      y = s === 'below' ? r.bottom + GAP : r.top - GAP - h;
      tip.style.setProperty('--ax', Math.min(Math.max(r.left + r.width / 2 - x, 18), w - 18) + 'px');
    } else if (s === 'left' || s === 'right') {
      x = s === 'left' ? r.left - GAP - w : r.right + GAP;
      y = Math.min(Math.max(r.top + Math.min(r.height / 2, 40) - h / 2, 8), innerHeight - h - 8);
      tip.style.setProperty('--ay', Math.min(Math.max(r.top + Math.min(r.height / 2, 40) - y, 16), h - 16) + 'px');
    } else { x = (innerWidth - w) / 2; y = innerHeight * 0.8 - h; }
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  };

  tip.addEventListener('click', (e) => {
    if (e.target.closest('[data-skip]')) onSkip();
    if (e.target.closest('[data-ok]')) onOk();
  });

  return {
    /** html: the message ('' = just the ring). at: CSS selector to point at. ok: show an OK button. */
    show(html, { at = null, side: sd = 'below', ok = false, ring: withRing = true } = {}) {
      target = at; side = sd; ringOn = withRing;
      tip.className = 'tut-tip' + (html ? '' : ' ring-only');
      tip.innerHTML = `<div class="tt-msg">${html}</div>${ok ? '<button class="tt-ok" data-ok>OK <kbd>↵</kbd></button>' : ''}<button class="tt-x" data-skip title="Skip tutorial (Esc)">✕</button>`;
      tip.style.display = '';
      tip.style.animation = 'none'; void tip.offsetWidth; tip.style.animation = ''; // replay the pop-in
      place();
      clearInterval(timer); timer = setInterval(place, 120);
    },
    hide() { tip.style.display = 'none'; ring.style.display = 'none'; clearInterval(timer); timer = null; },
    remove() { clearInterval(timer); tip.remove(); ring.remove(); },
  };
}

const keys = (...k) => `<span class="tt-keys">${k.map((c) => `<kbd>${c}</kbd>`).join('')}</span>`;

/**
 * town: the Town. pickGuide(): puts a friendly person in front of the player and returns their town entity.
 */
export function startGuidedTutorial({ town, pickGuide, onEnd }) {
  if (active) return;
  let ended = false;
  const waiters = new Map();
  const seen = new Set();
  let goResolve = null;
  const ok = () => { if (goResolve) { const g = goResolve; goResolve = null; g(); } };

  const tip = makeCallout(() => finish(), ok);
  const say = (html, opts) => { if (!ended) tip.show(html, opts); };

  /** Remove everything the tutorial added, whichever way it ends. */
  const cleanup = () => {
    tip.remove();
    document.querySelectorAll('.tut-ring, .tut-tip, .tut-done').forEach((el) => el.remove());
    document.querySelectorAll('.tut-pick').forEach((el) => el.classList.remove('tut-pick'));
    town.clearGuide();
    hideCoach();
  };
  const finish = () => {
    if (ended) return;
    ended = true; active = null;
    window.removeEventListener('keydown', onKey);
    cleanup();
    try { localStorage.setItem(KEY, '1'); } catch { /* ignore */ }
    for (const w of waiters.values()) w();
    waiters.clear();
    ok();
    onEnd?.();
  };
  const onKey = (e) => {
    if (e.key === 'Enter') ok();
    if (e.key === 'Escape') finish();
  };
  window.addEventListener('keydown', onKey);

  const until = async (cond) => { while (!ended && !cond()) await sleep(150); };
  const chatClosed = () => !document.querySelector('.chat');
  const waitEvent = (name) => new Promise((resolve) => {
    if (seen.has(name)) { seen.delete(name); return resolve(); }
    waiters.set(name, resolve);
  });
  const gotIt = () => new Promise((resolve) => {
    if (ended) return resolve();
    if (town.mode === 'play') { town.mouseFree = true; town.releaseMouse(); } // show the cursor so OK can be clicked
    goResolve = resolve;
  });

  active = {
    stop: finish,
    last: {},
    notify(name, data) {
      active.last = { ...active.last, [name]: data };
      const w = waiters.get(name);
      if (w) { waiters.delete(name); w(data); } else seen.add(name);
    },
  };

  (async () => {
    // walk
    say(`${keys('W', 'A', 'S', 'D')} walk`);
    const p0 = town.player.pos.clone();
    await until(() => town.player.pos.distanceTo(p0) > 4);
    if (ended) return;

    // the glowing person (the game's own "E Approach" prompt takes over once you are close)
    const target = pickGuide();
    town.setGuide(target, '👋 Say hi');
    say('Find the <b>👋</b>');
    await until(() => town.nearby?.id === target.id || seen.has('approachStart'));
    if (ended) return;
    tip.hide();
    await waitEvent('approachStart');
    if (ended) return;
    town.clearGuide();

    // the opener: a sticker on the safe one, nothing else
    tip.hide();
    await sleep(350);
    const first = [...document.querySelectorAll('.chat .choice')].find((b) => /interrupt|coffee/i.test(b.textContent));
    first?.classList.add('tut-pick');
    await waitEvent('opener');
    if (ended) return;
    const res = active.last.opener || {};
    document.querySelectorAll('.tut-pick').forEach((b) => b.classList.remove('tut-pick'));

    // the numbers that just changed
    await sleep(900);
    say('<b>💪</b> confidence<br><b>⭐</b> score · 150 opens the club', { at: '#hud-stats', ok: true });
    await gotIt();
    if (ended) return;

    if (res.outcome && res.outcome !== 'shutdown') {
      say('', { at: '#ap-go' });
      await waitEvent('chatStart');
      if (ended) return;
      say('👀 Watch their face', { at: '.chat', side: 'above', ring: false });
      await Promise.race([waitEvent('replied'), until(chatClosed)]);          // the chat can end before they reply (time up, walked away)
      if (ended) return;
      tip.hide();
      await until(() => document.querySelector('.coach-card') || chatClosed() || !getSettings().coach); // no card ever comes if coaching is off
      if (document.querySelector('.coach-card')) {
        say('💡 Why it worked', { at: '.coach-card', side: 'left', ok: true });
        await gotIt();
      }
    } else {
      say('😅 Happens. Try someone else', { ok: true });
      await gotIt();
    }
    if (ended) return;

    // the clock
    say('⏱ A day is 5 min', { at: '#hud-day', ok: true });
    await gotIt();
    if (ended) return;
    tip.hide();
    if (!document.querySelector('.chat')) { // a quick send-off, unless you are still mid-conversation
      const done = document.createElement('div'); done.className = 'tut-done'; done.textContent = 'Go meet people! 🎉';
      ui().appendChild(done);
      await sleep(1800);
    }
    finish();
  })();
}
