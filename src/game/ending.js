// Phase 3: what your run adds up to. Pure data and rules (no appearance code, no UI).
import { rankFor } from './ranks.js';
import { partnerWord } from './phase2.js';

/** One line about a partner's quirk, from what you learned about them. */
export function quirkLine(person, rating) {
  const q = person?.quirks || {};
  const bits = [];
  if (q.fav) bits.push(`still talks about ${q.fav}`);
  // The weekly stories are written the way they would say them ("I ran out of croissants…"), so they go in quotes rather than into our sentence.
  // Straight quotes inside the story become single curly ones, so the nesting reads cleanly.
  if (q.week) bits.push(`and once told you: “This week ${q.week.replace(/"([^"]*)"/g, '‘$1’')}.”`);
  return bits.length ? bits.join(' ') : 'is still a mystery in the best way';
}

const EPILOGUES = {
  Tourist: 'You mostly watched Paris go by. That is fine. Everyone starts as a tourist, and every great storyteller was one once.',
  Local: 'You found your feet. A few real conversations, a couple of numbers: you now know your way around the street.',
  Regular: 'People started to recognise you, and it felt good. You are building something real, one conversation at a time.',
  Charmer: 'Conversations come easily now. You read people, you ask good questions, and people remember you after you leave.',
  Fuckboi: 'Plenty of attention, plenty of juggling. Be honest with yourself: is this the life you want, or just the score?',
  'Rizz God': 'You did it all. Every skill, every read, every call. You reached the top of the city.',
};
export const epilogueFor = (rank) => EPILOGUES[rank.name] || EPILOGUES.Local;

/** What to call the people you chose to date, for the hidden question. */
export const lookingWord = (lookingFor) => (lookingFor === 'women' ? 'girls' : lookingFor === 'men' ? 'guys' : 'people');

export const ANSEL_QUOTE = 'Dating is a skill, not a verdict on you. Separate your ego from building the skill. If a coach fixed your basketball shot you wouldn\'t take it personally, yet a rejection often feels like a judgement on who you are. Treat it as feedback on technique.';

/** Build the ending from a finished Phase 2. partners: [{ id, name, gender, rating }]. */
export function buildEnding({ partners, points }) {
  const rank = rankFor(points);
  return {
    rank, points,
    hidden: !!rank.top, // only the top rank unlocks the hidden Ansel Lim ending
    partners: partners.map((p) => ({ ...p, word: partnerWord(p.gender) })),
  };
}

/** The result of the hidden ending's question. 'others' = chose the people (the skill-issue ending). */
export function anselOutcome(choice) {
  return choice === 'self'
    ? { id: 'self', charm: 'halo', title: 'The Halo', ending: 'ansel-self' }
    : { id: 'others', charm: 'bandage', title: 'Skill Issue', ending: 'ansel-others' };
}
