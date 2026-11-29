// Player settings (stored in localStorage). Nothing here touches avatar code.
const KEY = 'rizz.settings.v1';
// easy: exact ratings, tone icons on replies, extra hints, and a slower fade in Phase 2.
// plainOnly: show lesson jargon as plain English only (no words like "qualifying" or "neg").
const DEFAULTS = { sensitivity: 1, invertY: false, easy: false, sound: true, plainOnly: false, coach: true };

let state = load();
const listeners = new Set();

function load() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEFAULTS }; }
}

export const getSettings = () => state;
export const onSettings = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

export function setSetting(key, value) {
  if (key === 'sensitivity') value = Math.max(0.2, Math.min(4, Number(value) || 1));
  state = { ...state, [key]: value };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
  listeners.forEach((fn) => fn(state));
}
