// What each person remembers about you: how many times you've met, rapport, memorable moments,
// whether you have their number, your text thread, and any plan to meet.
const KEY = 'rizz.rel.v1';

const fresh = () => ({
  met: 0, lastDay: -1, rapport: 20, number: false,
  memories: [], // { tag, line, used, bad }  what THEY bring up when they see you again
  seen: [],     // conversation beat ids already played
  thread: [],   // { from: 'me' | 'them', text, day }
  awaiting: null, // a text from them that's waiting for your reply: { ref }
  textSeen: [], textedDay: -1, coldUntil: -1,
  meetup: null, // { day, place }
  dates: 0,
});

let rels = load();
function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }

export function getRel(id) {
  if (!rels[id]) rels[id] = fresh();
  return rels[id];
}
export const allRels = () => rels;
export function saveRels() { try { localStorage.setItem(KEY, JSON.stringify(rels)); } catch { /* ignore */ } }
export function resetRels() { rels = {}; saveRels(); }
export const clampRapport = (n) => Math.max(0, Math.min(100, n));
