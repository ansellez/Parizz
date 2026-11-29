// What makes each person themselves, beyond their archetype: a speaking voice and a few interests.
// Derived from their seed, so it is stable and needs no saved data.
import { mulberry32, shuffle } from './rng.js';

export const VOICES = ['dry', 'bubbly', 'shy', 'smooth', 'blunt'];
export const INTEREST_IDS = ['music', 'travel', 'food', 'fitness', 'books', 'film', 'art', 'dogs', 'tech', 'fashion', 'nature', 'games',
  'perfume', 'animals', 'coffee', 'plants', 'astrology', 'sports', 'cooking', 'photography', 'dancing', 'languages', 'comedy', 'history'];

// Each personality leans toward a couple of voices, but individuals still vary.
const VOICE_BY_ARCHETYPE = {
  barista: ['dry', 'smooth', 'blunt'],
  artist: ['shy', 'dry', 'smooth'],
  busker: ['smooth', 'bubbly', 'blunt'],
  bookseller: ['dry', 'blunt', 'shy'],
  runner: ['bubbly', 'blunt', 'smooth'],
  baker: ['bubbly', 'shy', 'blunt'],
};

export function voiceFor(person) {
  const r = mulberry32(((person.seed ?? 0) ^ 0x7f4a7c15) >>> 0);
  const pool = VOICE_BY_ARCHETYPE[person.archetype] || VOICES;
  return r() < 0.8 ? pool[Math.floor(r() * pool.length)] : VOICES[Math.floor(r() * VOICES.length)];
}

/** Four interests, in the order they'd bring them up. */
export function interestsFor(person) {
  const r = mulberry32(((person.seed ?? 0) ^ 0x2545f491) >>> 0);
  return shuffle(INTEREST_IDS, r).slice(0, 4);
}
