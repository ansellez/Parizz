// Run history: the last 20 finished runs as cards, plus your best score and lifetime skill record.
// Runs are self-contained (a new run starts fresh), but this record and your Wardrobe unlocks persist.
import { addStats } from './skills.js';
const KEY = 'rizz.history.v1';
export const MAX_RUNS = 20;

const fresh = () => ({ runs: [], best: 0, skills: {} });
let state = (() => { try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return fresh(); } })();
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ } };

export const getHistory = () => state;
export const bestScore = () => state.best;

/** entry: { rank, points, partners: [{name, rating, gender}], streetPoints, approaches, numbers, bestStreak, ending, skills } */
export function addRun(entry) {
  const run = { ...entry, at: Date.now() };
  const isBest = run.points > state.best;
  state.runs = [run, ...state.runs].slice(0, MAX_RUNS);
  if (isBest) state.best = run.points;
  addStats(state.skills, entry.skills);
  persist();
  return { isBest };
}

export function clearHistory() { state = fresh(); persist(); }
