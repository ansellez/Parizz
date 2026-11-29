// Player progress. NOTE: nothing in src/game may import from src/avatar (see scripts/check.mjs).
const KEY = 'rizz.progress.v1';

const fresh = () => ({ wRizz: 0, ick: 0, events: 0, chatsCompleted: 0, connections: 0, announced: [] });

let state = load();
const listeners = new Set();

function load() {
  try {
    return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return fresh();
  }
}
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage may be unavailable */ }
  listeners.forEach((fn) => fn(state));
}

export const getProgress = () => state;
export const onProgress = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export function addWRizz(n = 1) { state.wRizz += n; persist(); }
export function addIck(n = 1) { state.ick += n; persist(); }
export function addEvent() { state.events += 1; persist(); }
export function completeChat(connected) {
  state.chatsCompleted += 1;
  if (connected) state.connections += 1;
  persist();
}
export function markAnnounced(ids) {
  state.announced = [...new Set([...state.announced, ...ids])];
  persist();
}
export function resetProgress() { state = fresh(); persist(); }
