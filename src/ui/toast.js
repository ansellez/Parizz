import { sfx } from '../audio.js';
// Small shared UI bits: toast, floating "W RIZZ" flashes, and the unlock pop-up.
const ui = () => document.getElementById('ui');

export function toast(msg, ms = 2400) {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  ui().appendChild(el);
  setTimeout(() => el.remove(), ms);
}

/** Big floating text. kind: 'win' | 'ick' | 'event' */
export function flash(text, kind = 'win') {
  const el = document.createElement('div');
  el.className = 'flash ' + (kind === 'win' ? '' : kind);
  el.textContent = text;
  ui().appendChild(el);
  setTimeout(() => el.remove(), 1300);
}

/** Fun pop-up for newly unlocked cosmetics. */
export function celebrateUnlocks(items, { onWardrobe } = {}) {
  if (!items.length) return;
  sfx('unlock');
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `
    <div class="card">
      <div style="font-size:3rem">🎉</div>
      <h2>${items.length > 1 ? 'New cosmetics unlocked!' : 'New cosmetic unlocked!'}</h2>
      <div class="unlock-list">${items.map((i) => `<div>✨ ${i.name}</div>`).join('')}</div>
      <p style="margin:0;font-weight:700">Nice rizz. They're waiting in your Wardrobe.</p>
      <div class="row">
        ${onWardrobe ? '<button class="btn pink" data-a="w">Try it on 👗</button>' : ''}
        <button class="btn mint" data-a="ok">Sick</button>
      </div>
    </div>`;
  m.addEventListener('click', (e) => {
    const a = e.target.closest('button')?.dataset.a;
    if (!a) return;
    m.remove();
    if (a === 'w') onWardrobe?.();
  });
  ui().appendChild(m);
}

/** Fade to black, run `change` while the screen is dark, then fade back in. */
export async function blackout(change, ms = 320) {
  const el = document.createElement('div');
  el.style.cssText = `position:fixed;inset:0;background:#000;opacity:0;z-index:95;pointer-events:none;transition:opacity ${ms}ms`;
  ui().appendChild(el);
  void el.offsetWidth;
  el.style.opacity = 1;
  await new Promise((r) => setTimeout(r, ms + 40));
  await change();
  el.style.opacity = 0;
  await new Promise((r) => setTimeout(r, ms + 40));
  el.remove();
}
