// The current run's street stats: confidence, points, streaks. Reset when a new run starts.
import { startConfidenceBonus, bandageEquipped } from './charms.js';
import { addStats } from './skills.js';
const KEY = 'rizz.run.v1';
export const CLUB_THRESHOLD = 150; // points that open the nightclub
export const PERFORMER_THRESHOLD = 300; // points that let you meet the club's stage performers

const fresh = () => ({ confidence: 50 + startConfidenceBonus(), bandageUsed: false, skills: {}, points: 0, streak: 0, bestStreak: 0, approaches: 0, hooks: 0, polite: 0, shutdowns: 0, numbers: 0, clubOpen: false, performersOpen: false });
let state = (() => { try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return fresh(); } })();
const listeners = new Set();
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ } listeners.forEach((f) => f(state)); };

export const getRun = () => state;
export const onRun = (f) => { listeners.add(f); return () => listeners.delete(f); };
export const resetRun = () => { state = fresh(); persist(); };
const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));
// The Skill Issue Bandage: the first rejection of each day costs nothing.
function absorb(d) {
  if (d < 0 && bandageEquipped() && !state.bandageUsed) { state.bandageUsed = true; return 0; }
  return d;
}
export function adjustConfidence(d) { state.confidence = clamp(state.confidence + absorb(d)); persist(); }
export function startNewDay() { state.bandageUsed = false; persist(); }
/** Add a chat's tone record to this run's skill stats. */
export function addRunSkills(toneStats) { if (!state.skills) state.skills = {}; addStats(state.skills, toneStats); persist(); }
export function addPoints(n) { state.points += n; persist(); }
export function markNumber() { state.numbers += 1; persist(); }

/**
 * Score an approach. outcome: 'hook' | 'polite' | 'shutdown'. Returns { gained, streak, bonus }.
 * Points = rating x how it went, plus a bonus for each approach in a row that didn't get shut down.
 */
export function recordApproach(outcome, rating, { moodMult = 1, goodRead = false } = {}) {
  state.approaches += 1;
  if (outcome === 'shutdown') { state.shutdowns += 1; state.streak = 0; }
  else { state.streak += 1; state.bestStreak = Math.max(state.bestStreak, state.streak); outcome === 'hook' ? state.hooks++ : state.polite++; }
  const base = Math.round((outcome === 'hook' ? rating * 2 : outcome === 'polite' ? rating : 0) * moodMult);
  const streakBonus = outcome === 'shutdown' ? 0 : Math.max(0, state.streak - 1) * 2;
  const readBonus = goodRead ? 3 : 0;
  const bonus = streakBonus + readBonus;
  state.points += base + bonus;
  adjustConfidenceQuiet(outcome === 'hook' ? 6 : outcome === 'polite' ? 2 : -8);
  persist();
  return { gained: base + bonus, streak: state.streak, bonus, readBonus, base };
}
function adjustConfidenceQuiet(d) { state.confidence = clamp(state.confidence + absorb(d)); }
export function checkPerformers() {
  if (!state.performersOpen && state.points >= PERFORMER_THRESHOLD) { state.performersOpen = true; persist(); return true; }
  return false;
}
export function checkClub() {
  if (!state.clubOpen && state.points >= CLUB_THRESHOLD) { state.clubOpen = true; persist(); return true; }
  return false;
}
