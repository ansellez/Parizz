// The pool of people who can appear on the streets. Each person keeps the same name, personality and
// quirks forever, so when you meet them again on a later day they are the same person.
import { ARCHETYPES, ARCHETYPE_IDS } from './convos/index.js';
import { mulberry32, pick, shuffle } from './rng.js';

const KEY = 'rizz.people.v2';
export const POOL_SIZE = 42;
export const CLUB_SIZE = 16;
export const PERFORMER_SIZE = 6;

const WOMEN = ['Camille', 'Léa', 'Chloé', 'Manon', 'Inès', 'Jade', 'Zoé', 'Lucie', 'Emma', 'Sofia', 'Nadia', 'Amara', 'Yuki', 'Mei', 'Priya', 'Elena', 'Clara', 'Alice', 'Nora', 'Salomé', 'Maya', 'Louise', 'Anaïs', 'Juliette', 'Rosa', 'Ava', 'Thalia', 'Selin', 'Ilona', 'Margaux', 'Eva', 'Lina', 'Hana', 'Mira', 'Noor', 'Agathe', 'Colette', 'Daria', 'Fiona', 'Gaia', 'Lola', 'Romy'];
const MEN = ['Lucas', 'Hugo', 'Louis', 'Théo', 'Nathan', 'Jules', 'Arthur', 'Adam', 'Malik', 'Mateo', 'Kenji', 'Raj', 'Omar', 'Luca', 'Antoine', 'Mathis', 'Gabriel', 'Léo', 'Noah', 'Samuel', 'Yann', 'Ethan', 'Rémi', 'Victor', 'Elias', 'Tom', 'Max', 'Pablo', 'Idris', 'Joon', 'Felix', 'Oscar', 'Dario', 'Karim', 'Sacha', 'Basile', 'Nico', 'Alex', 'Étienne', 'Ravi', 'Jonas', 'Milo'];
// Each gender needs at least POOL_SIZE + CLUB_SIZE + PERFORMER_SIZE (64) names, because "Match with: Men" or "Women" makes the whole city one gender.
const MORE_WOMEN = ['Océane', 'Violette', 'Anouk', 'Stella', 'Céleste', 'Ambre', 'Leïla', 'Sacha', 'Mathilde', 'Cléo', 'Roxane', 'Esmée', 'Tess', 'Yasmine', 'Noémie', 'Pauline', 'Linh', 'Dalia', 'Maëlle', 'Ivy',
  'Apolline', 'Bérénice', 'Capucine', 'Eloïse', 'Garance', 'Héloïse', 'Joséphine', 'Lou', 'Nina', 'Olga', 'Thaïs', 'Zélie'];
const MORE_MEN = ['Gaspard', 'Lorenzo', 'Axel', 'Enzo', 'Maxime', 'Valentin', 'Soren', 'Dorian', 'Ismaël', 'Rafael', 'Bastien', 'Anton', 'Kévin', 'Marius', 'Tiago', 'Cyril', 'Zack', 'Benoît', 'Amir', 'Remy',
  'Augustin', 'Baptiste', 'Clément', 'Damien', 'Émile', 'Florian', 'Guillaume', 'Hector', 'Ibrahim', 'Joaquin', 'Lenny', 'Nolan'];

/** The next name nobody in the city has yet, for this gender. (A name that appears on both lists, like Sacha, is only used once.) */
function takeName(list, used, fallback) {
  while (list.length) { const n = list.pop(); if (!used.has(n)) { used.add(n); return n; } }
  used.add(fallback);
  return fallback;
}

export function generatePool(lookingFor, seed = (Math.random() * 1e9) | 0) {
  const rng = mulberry32(seed);
  const women = shuffle([...WOMEN, ...MORE_WOMEN], rng), men = shuffle([...MEN, ...MORE_MEN], rng);
  const used = new Set();
  const people = [];
  for (let i = 0; i < POOL_SIZE; i++) {
    const gender = lookingFor === 'men' ? 'man' : lookingFor === 'women' ? 'woman' : rng() < 0.5 ? 'man' : 'woman';
    const archetype = ARCHETYPE_IDS[i % ARCHETYPE_IDS.length];
    const arch = ARCHETYPES[archetype];
    const name = takeName(gender === 'man' ? men : women, used, 'Guest' + i);
    // Everyone is a little different from their archetype: a personal nudge to what they enjoy.
    const j = () => pick([-0.5, 0, 0, 0.5], rng);
    people.push({
      id: 'p' + i, name, gender, archetype, seed: (rng() * 1e9) | 0,
      quirks: { fav: pick(arch.quirks.fav, rng), week: pick(arch.quirks.week, rng) },
      tasteMod: { warm: j(), banter: j(), neg: j(), bold: j() },
    });
  }
  const pool = { lookingFor, seed, people };
  addClubPeople(pool);
  addPerformers(pool);
  return pool;
}

/**
 * The nightclub crowd: people rated 7-10. They live in the same pool (so numbers, texting and Phase 2 just work)
 * but only ever appear in the club. Safe to call on an older save that doesn't have them yet.
 */
export function addClubPeople(pool) {
  if (pool.people.some((p) => p.venue === 'club')) return pool;
  const rng = mulberry32((pool.seed ^ 0xc1ab) >>> 0);
  const used = new Set(pool.people.map((p) => p.name));
  const women = shuffle([...WOMEN, ...MORE_WOMEN], rng).filter((n) => !used.has(n));
  const men = shuffle([...MEN, ...MORE_MEN], rng).filter((n) => !used.has(n));
  const ratings = [7, 7, 7, 8, 8, 8, 8, 8, 9, 9, 9, 9, 10, 10, 8, 9];
  for (let i = 0; i < CLUB_SIZE; i++) {
    const gender = pool.lookingFor === 'men' ? 'man' : pool.lookingFor === 'women' ? 'woman' : rng() < 0.5 ? 'man' : 'woman';
    const archetype = ARCHETYPE_IDS[i % ARCHETYPE_IDS.length];
    const arch = ARCHETYPES[archetype];
    const j = () => pick([-0.5, 0, 0, 0.5], rng);
    pool.people.push({
      id: 'c' + i, venue: 'club', rating: ratings[i % ratings.length],
      name: takeName(gender === 'man' ? men : women, used, 'Guest' + i), gender, archetype, seed: (rng() * 1e9) | 0,
      quirks: { fav: pick(arch.quirks.fav, rng), week: pick(arch.quirks.week, rng) },
      tasteMod: { warm: j(), banter: j(), neg: j(), bold: j() },
    });
  }
  return pool;
}

/**
 * The club's stage performers: dancers rated 9-10 who only talk to you once you have earned the points (see run.js).
 * They are people like anyone else (a name, a personality, a rating), and they are treated with the same respect rules.
 */
export function addPerformers(pool) {
  if (pool.people.some((p) => p.venue === 'stage')) return pool;
  const rng = mulberry32((pool.seed ^ 0x57a6e) >>> 0);
  const used = new Set(pool.people.map((p) => p.name));
  const women = shuffle([...WOMEN, ...MORE_WOMEN], rng).filter((n) => !used.has(n));
  const men = shuffle([...MEN, ...MORE_MEN], rng).filter((n) => !used.has(n));
  const ratings = [9, 9, 10, 9, 10, 9];
  const archetypes = ['busker', 'runner', 'artist', 'baker', 'busker', 'barista']; // performers lean expressive
  for (let i = 0; i < PERFORMER_SIZE; i++) {
    const gender = pool.lookingFor === 'men' ? 'man' : pool.lookingFor === 'women' ? 'woman' : rng() < 0.5 ? 'man' : 'woman';
    const arch = ARCHETYPES[archetypes[i]];
    const j = () => pick([-0.5, 0, 0, 0.5], rng);
    pool.people.push({
      id: 'f' + i, venue: 'stage', role: 'performer', rating: ratings[i],
      name: takeName(gender === 'man' ? men : women, used, 'Star' + i), gender, archetype: archetypes[i], seed: (rng() * 1e9) | 0,
      quirks: { fav: pick(arch.quirks.fav, rng), week: pick(arch.quirks.week, rng) },
      tasteMod: { warm: j(), banter: j(), neg: j(), bold: j() },
    });
  }
  return pool;
}

export const streetPeople = (pool) => pool.people.filter((p) => !p.venue);
export const performerPeople = (pool) => pool.people.filter((p) => p.venue === 'stage');
export const clubPeople = (pool) => pool.people.filter((p) => p.venue === 'club');

export function personTaste(person) {
  const base = ARCHETYPES[person.archetype].taste;
  const t = { ...base };
  for (const [k, v] of Object.entries(person.tasteMod || {})) t[k] = (t[k] ?? 0) + v;
  return t;
}

export function loadPool(lookingFor) {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw && raw.lookingFor === lookingFor && raw.people?.length) { let changed = false; if (!raw.people.some((p) => p.venue === 'club')) { addClubPeople(raw); changed = true; } if (!raw.people.some((p) => p.venue === 'stage')) { addPerformers(raw); changed = true; } if (repairOldSave(raw)) changed = true; if (changed) savePool(raw); return raw; }
  } catch { /* fall through */ }
  const fresh = generatePool(lookingFor);
  savePool(fresh);
  return fresh;
}
/**
 * Older saves can hold two things that were fixed later: stand-in names ("Star4", "Guest2") from when a one-gender city ran out
 * of names, and a busker who liked "my own half-finished songs" (which reads wrong when other people repeat it).
 */
function repairOldSave(pool) {
  let changed = false;
  const used = new Set(pool.people.map((p) => p.name));
  const women = shuffle([...WOMEN, ...MORE_WOMEN], mulberry32((pool.seed ^ 0x5eed) >>> 0)).filter((n) => !used.has(n));
  const men = shuffle([...MEN, ...MORE_MEN], mulberry32((pool.seed ^ 0x5eed) >>> 0)).filter((n) => !used.has(n));
  for (const p of pool.people) {
    if (/^(Star|Guest)\d+$/.test(p.name)) { p.name = takeName(p.gender === 'man' ? men : women, used, p.name); changed = true; }
    if (p.quirks?.fav === 'my own half-finished songs') { p.quirks.fav = 'half-finished original songs'; changed = true; }
  }
  return changed;
}
export function savePool(p) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* ignore */ }
}

/**
 * Each person's hidden 1-10 rating (their difficulty). Most people are 3-6, 7-8 is uncommon, 9-10 is rare.
 * Derived from their seed, so it never changes and needs no saved data.
 */
export function ratingFor(person) {
  if (person.rating) return person.rating; // club people have a fixed high rating
  const r = mulberry32(((person.seed ?? 0) ^ 0x9e3779b9) >>> 0)();
  const table = [[0.04, 2], [0.13, 3], [0.33, 4], [0.58, 5], [0.8, 6], [0.92, 7], [0.97, 8], [0.995, 9], [1, 10]];
  for (const [p, v] of table) if (r <= p) return v;
  return 5;
}
