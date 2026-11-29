// Day cycle. Each day a different crowd is on the street, and a real-time clock runs the day
// (it keeps running while you talk, so spamming approaches costs you time). Phase 1 lasts a fixed number of days.
import { mulberry32, shuffle } from './rng.js';

const KEY = 'rizz.day.v2';
export const DAY_SECONDS = 300;  // real seconds per day (5 minutes). The clock does NOT pause in chats
export const PHASE1_DAYS = 4;
export const CROWD_SIZE = 20;

let state = load();
function load() {
  try {
    const st = { num: 1, clock: 0, crowd: [], ...JSON.parse(localStorage.getItem(KEY) || '{}') };
    st.clock = Math.min(st.clock || 0, DAY_SECONDS - 15); // never resume a save with the day already over
    return st;
  } catch { return { num: 1, clock: 0, crowd: [] }; }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ } }

export const getDay = () => state;
export const dayFraction = () => Math.min(1, state.clock / DAY_SECONDS);
export const saveDay = save;
/** Advance the street clock. Returns true when the day is over. */
/** Advance the day clock. It stops at the end of the day, so a chat that runs long never pushes it past 5:00. Returns true once time is up. */
export function tickClock(dt) { state.clock = Math.min(DAY_SECONDS, state.clock + dt); return state.clock >= DAY_SECONDS; }
export function resetDays() { state = { num: 1, clock: 0, crowd: [] }; save(); }

/** Who's out today: anyone you arranged to meet, most people you know, and fresh faces. */
export function pickCrowd(pool, getRel, day) {
  const rng = mulberry32(day * 7919 + pool.seed);
  const ids = pool.people.filter((p) => !p.venue).map((p) => p.id);
  const crowd = new Set();
  for (const id of ids) if (getRel(id).meetup?.day === day) crowd.add(id);
  const known = shuffle(ids.filter((id) => getRel(id).met > 0 && !crowd.has(id)), rng);
  for (const id of known) if (crowd.size < CROWD_SIZE - 6 && rng() < 0.55) crowd.add(id);
  const unmet = shuffle(ids.filter((id) => getRel(id).met === 0 && !crowd.has(id)), rng);
  for (const id of unmet) if (crowd.size < CROWD_SIZE) crowd.add(id);
  for (const id of shuffle(ids.filter((i) => !crowd.has(i)), rng)) if (crowd.size < CROWD_SIZE) crowd.add(id);
  return [...crowd];
}

/** Who's in the club tonight: most of the club's regulars, shuffled, with anyone you arranged to meet. */
export function pickClubCrowd(pool, getRel, day) {
  const rng = mulberry32(day * 104729 + pool.seed + 5);
  const ids = pool.people.filter((p) => p.venue === 'club').map((p) => p.id);
  const crowd = new Set(ids.filter((id) => getRel(id).meetup?.day === day));
  for (const id of shuffle(ids, rng)) if (crowd.size < 12) crowd.add(id);
  return [...crowd];
}

export function ensureCrowd(pool, getRel) {
  const valid = state.crowd.length && state.crowd.every((id) => pool.people.some((p) => p.id === id));
  if (!valid) { state.crowd = pickCrowd(pool, getRel, state.num); save(); }
  return state.crowd;
}

/** Start the next day with a new crowd. Returns the new day number. */
export function nextDay(pool, getRel) {
  state.num += 1;
  state.clock = 0;
  state.crowd = pickCrowd(pool, getRel, state.num);
  save();
  return state.num;
}
