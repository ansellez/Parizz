// Approaching someone: you read their body language from a distance, pick an opener, and their reaction
// decides whether a conversation even starts. Appearance never enters this: only mood, taste, rating, confidence.
import { rateTone, outcomeFor } from './scoring.js';
import { personTaste } from './people.js';
import { mulberry32, pick, shuffle } from './rng.js';
import { voiceFor } from './traits.js';
import { weatherMod, weatherOpenCut, weatherBusyCut } from './weather.js';

export const pronouns = (p) => (p.gender === 'man' ? { S: 'He', s: 'he', o: 'him', p: 'his' } : { S: 'She', s: 'she', o: 'her', p: 'her' });
export const subst = (text, person) => {
  const pr = pronouns(person);
  return text.replaceAll('{S}', pr.S).replaceAll('{s}', pr.s).replaceAll('{o}', pr.o).replaceAll('{p}', pr.p);
};

/** How someone is today: open (relaxed, looking around), busy (phone, headphones) or closed (arms crossed, turned away). */
export function moodFor(person, day, weather = 'cloudy') {
  const r = mulberry32(((person.seed ?? 0) ^ Math.imul(day + 1, 2654435761)) >>> 0)();
  const open = weatherOpenCut(weather); // in the rain more people hurry past
  return r < open ? 'open' : r < weatherBusyCut(weather, open) ? 'busy' : 'closed';
}

/** How readable they are, 0.35 (poker-faced) to 1 (wears everything on their face). Hidden. */
export function expressivenessOf(person) {
  return 0.35 + mulberry32(((person.seed ?? 0) ^ 0x5bd1e995) >>> 0)() * 0.65;
}

// Poses shown in the world while they're standing still, so you can read them before approaching.
export const MOOD_POSE = { open: ['open', 'touch'], busy: ['phone'], closed: ['crossed', 'turned'] };
export const MOOD_TEXT = {
  open: '{S} looks relaxed, glancing around with a hint of a smile.',
  busy: '{S} is absorbed in {p} phone.',
  closed: '{S} has {p} arms crossed and is angled slightly away.',
};

/** A rating as you'd guess it from across the street: a range that tightens to an exact number once you've talked. */
export function ratingText(person, rating, { known = false, easy = false } = {}) {
  if (known || easy) return String(rating);
  const lo = Math.max(1, Math.min(8, rating - (mulberry32(((person.seed ?? 0) ^ 0x1234567) >>> 0)() < 0.5 ? 0 : 1)));
  return `${lo}–${lo + 2}`;
}

export const OPENERS = [
  { id: 'warm', tone: 'warm', text: "Sorry to interrupt. I just had to say hi. I'm {me}." },
  { id: 'banter', tone: 'banter', text: 'Okay, I have to ask: are you always this effortlessly cool, or is it a special occasion?' },
  { id: 'curious', tone: 'curious', text: "Excuse me, do you know a good place to get coffee around here? I'm still figuring this street out." },
  { id: 'bold', tone: 'bold', text: "I'm going to be direct: I noticed you, and I wanted to say hello. I'm {me}." },
  { id: 'neg', tone: 'neg', text: "You look like you're pretending not to notice that people are looking at you. How's that going?" },
  { id: 'flat', tone: 'flat', text: 'Hey.' },
];

/** Four openers to choose from (always at least one respectful one). */
export function openerChoices(rng = Math.random) {
  const [warm, curious] = [OPENERS[0], OPENERS[2]];
  const rest = shuffle(OPENERS.filter((o) => o !== warm && o !== curious), rng).slice(0, 2);
  return shuffle([warm, curious, ...rest], rng).map((o) => ({ ...o }));
}

// How the mood changes each kind of opener. Busy and closed people dislike being approached, but a
// respectful "sorry to interrupt" or a genuine question gets through far more often than a line.
const MOOD_MOD = {
  open: { warm: 0.5, curious: 0.5, banter: 1, neg: 0, bold: 1, flat: -1, tryhard: -0.5, rude: 0 },
  busy: { warm: -0.5, curious: 0, banter: -2, neg: -2.5, bold: -2.5, flat: -1.5, tryhard: -3, rude: 0 },
  closed: { warm: -2.5, curious: -2.5, banter: -3.5, neg: -4, bold: -4, flat: -3, tryhard: -4, rude: 0 },
};

// ---- how they feel today. Readable from the first tell; it shifts what works with them.
export const VIBES = ['playful', 'serious', 'tired', 'bright'];
export function vibeFor(person, day) {
  const r = mulberry32(((person.seed ?? 0) ^ Math.imul(day + 11, 0x85ebca6b)) >>> 0)();
  return r < 0.3 ? 'playful' : r < 0.55 ? 'serious' : r < 0.75 ? 'tired' : 'bright';
}
export const VIBE_MOD = {
  playful: { warm: -0.3, curious: 0, banter: 1.2, neg: 1, bold: 0.6, flat: -1.2, tryhard: 0, rude: 0 },
  serious: { warm: 0.8, curious: 1, banter: -0.9, neg: -1.5, bold: -0.3, flat: -0.8, tryhard: -0.8, rude: 0 },
  tired: { warm: 0.3, curious: -0.3, banter: -0.6, neg: -1.2, bold: -1, flat: 0.5, tryhard: -0.6, rude: 0 },
  bright: { warm: 0.5, curious: 0.5, banter: 0.5, neg: 0, bold: 0.5, flat: -0.5, tryhard: 0.3, rude: 0 },
};
export const VIBE_LIKES = { playful: ['banter', 'neg'], serious: ['warm', 'curious'], tired: ['warm', 'flat'], bright: ['warm', 'banter', 'curious', 'bold'] };
export const VIBE_TELL = {
  playful: { pose: 'smirk', expr: 'smirk', emoji: '😏', text: '{S} has a playful glint in {p} eye.' },
  serious: { pose: 'neutral', expr: 'neutral', emoji: '🤔', text: '{S} seems thoughtful, a little more serious today.' },
  tired: { pose: 'neutral', expr: 'bored', emoji: '😴', text: '{S} looks tired and a bit distracted.' },
  bright: { pose: 'open', expr: 'happy', emoji: '😊', text: '{S} is beaming, clearly in a great mood.' },
};
/** Harder moods pay more if you win them over. */
export const MOOD_MULT = { open: 1, busy: 1.5, closed: 2 };
/** What a set is worth at best, shown before you approach. */
export const setValue = (rating, mood) => Math.round(rating * 2 * (MOOD_MULT[mood] || 1));
/** Expressive people show their mood of the day from a distance; reserved ones don't. */
export const showsVibe = (person) => expressivenessOf(person) > 0.55;

const OPENER_VOICE = {
  dry: { hook: ["Hm. Okay, that was better than most. I'm {name}."], polite: ["Sure. I'm {name}."] },
  bubbly: { hook: ["Oh my gosh, hi! I love the confidence! I'm {name}!"], polite: ["Oh! Hi! Um, sure, I'm {name}!"] },
  shy: { hook: ["Oh! Um, hi. That was... sweet. I'm {name}."], polite: ["Um, hi. I'm {name}."] },
  smooth: { hook: ["Well, hello. Now I'm curious. I'm {name}."], polite: ['Hello. I\'m {name}.'] },
  blunt: { hook: ["Huh. Okay. You have ten seconds. I'm {name}."], polite: ["Hi. I'm {name}. Go on."] },
};

const REPLY = {
  hook: ['Oh! Okay, hi. You have my attention. I\'m {name}.', 'Ha, well, that\'s a new one. Hi, I\'m {name}.'],
  polite: ["Oh, hi. Um, sure. I'm {name}.", "Hi. I wasn't expecting that. I'm {name}."],
  shutdown: {
    open: ["Sorry, I'm not really feeling that. Have a good day.", 'Hm, no thanks. Take care.'],
    busy: ["Sorry, I'm in the middle of something.", "Not now, sorry. I'm busy."],
    closed: ["No thanks. I'd rather be left alone.", "I'm not interested, sorry."],
  },
};

/**
 * Resolve an approach. Returns { outcome: 'hook' | 'polite' | 'shutdown', reply, score }.
 * hook = they're interested and the chat starts warm; polite = they'll talk, cautiously; shutdown = it ends here.
 */
/** How well an opener should land, without the random part. */
export function openerScore({ person, rating, mood, confidence, opener, wary = false, vibe = 'bright', weather = 'cloudy' }) {
  const s = rateTone(personTaste(person), opener.tone, 0, 20, { rating, confidence }) + (MOOD_MOD[mood][opener.tone] ?? 0) + (VIBE_MOD[vibe]?.[opener.tone] ?? 0) + weatherMod(weather, opener.tone);
  return wary ? s - 1.5 : s; // they remember you pushing last time
}

export function resolveApproach({ person, rating, mood, confidence, opener, wary = false, vibe = 'bright', weather = 'cloudy', rng = Math.random }) {
  // a little randomness so the same opener doesn't always get the same answer
  let s = openerScore({ person, rating, mood, confidence, opener, wary, vibe, weather }) + (rng() - 0.5) * 1.4;
  const o = outcomeFor(s, rating);
  const outcome = o === 'W' ? 'hook' : o === 'OK' ? 'polite' : 'shutdown';
  const lines = outcome === 'shutdown' ? REPLY.shutdown[mood] : (OPENER_VOICE[voiceFor(person)] || OPENER_VOICE.dry)[outcome];
  const goodRead = outcome !== 'shutdown' && (VIBE_LIKES[vibe] || []).includes(opener.tone); // the opener matched their mood today
  return { outcome, score: s, goodRead, reply: pick(lines, rng).replaceAll('{name}', person.name) };
}

// ---- the club: louder, and the crowd is mostly out to dance
export function clubMoodFor(person, day) {
  const r = mulberry32(((person.seed ?? 0) ^ Math.imul(day + 3, 2246822519)) >>> 0)();
  return r < 0.55 ? 'open' : r < 0.8 ? 'busy' : 'closed';
}
export const CLUB_MOOD_POSE = { open: ['dance'], busy: ['phone'], closed: ['crossed', 'turned'] };
export const CLUB_MOOD_TEXT = {
  open: '{S} is dancing, lost in the music, glancing your way now and then.',
  busy: '{S} is leaning on the bar, scrolling through {p} phone.',
  closed: '{S} stands with arms crossed, scanning the room with little interest.',
};
export const clubShout = (text) => '(over the music) ' + text;
