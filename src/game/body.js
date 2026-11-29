// Body language: how people show how a conversation is going. Tells encode their taste and mood, but some people
// are poker-faced or send mixed signals, and they get easier to read the more you meet them.
import { subst, VIBE_TELL } from './approach.js';
import { pick } from './rng.js';

const BEST_TONES = ['warm', 'curious', 'banter', 'neg', 'bold'];
export const bestTone = (taste) => BEST_TONES.reduce((a, b) => ((taste[b] ?? -9) > (taste[a] ?? -9) ? b : a));

// What it looks like when something lands, by the tone they enjoy most.
const GOOD = {
  warm: { pose: 'open', expr: 'happy', emoji: '🥰', text: '{S} tilts {p} head and softens, smiling warmly.' },
  curious: { pose: 'open', expr: 'happy', emoji: '🤩', text: '{S} leans in, eyes bright with interest.' },
  banter: { pose: 'smirk', expr: 'smirk', emoji: '😏', text: 'A smirk tugs at the corner of {p} mouth. {S} is enjoying this.' },
  neg: { pose: 'smirk', expr: 'smirk', emoji: '😏', text: '{S} raises one eyebrow, clearly enjoying the sparring.' },
  bold: { pose: 'touch', expr: 'shy', emoji: '😳', text: '{S} holds your gaze, then plays with {p} hair, a little flustered.' },
};
// What it looks like when something falls flat, by what you just did.
const BAD = {
  push: { pose: 'crossed', expr: 'cringe', emoji: '😒', text: '{S} crosses {p} arms and shifts away.' },
  flat: { pose: 'phone', expr: 'bored', emoji: '📱', text: "{S}'s eyes drop to {p} phone." },
  neg: { pose: 'back', expr: 'cringe', emoji: '😬', text: '{S} takes a small step back, unsure whether you are joking.' },
  banter: { pose: 'turned', expr: 'neutral', emoji: '🙄', text: '{S} gives a thin smile and turns slightly away.' },
  soft: { pose: 'turned', expr: 'shy', emoji: '😕', text: '{S} glances away, a little uncomfortable.' },
};
const NEUTRAL = { pose: 'neutral', expr: 'neutral', emoji: '🙂', text: '{S} listens politely, giving little away.' };
const COMPOSED = { pose: 'neutral', expr: 'neutral', emoji: '😐', text: '{S} keeps a composed, hard-to-read expression.' };
const MIXED = [
  { pose: 'back', expr: 'happy', emoji: '😬', text: '{S} smiles, but takes a half-step back.' },
  { pose: 'open', expr: 'bored', emoji: '🙄', text: '{S} leans in, though {p} eyes keep drifting.' },
];

/**
 * The tell after your last reply. `readability` is expressiveness plus familiarity (0..1):
 * low readability means composed, hard-to-read tells and the occasional mixed signal.
 */
export function tellFor({ person, taste, outcome, tone, readability, rng = Math.random }) {
  let t;
  if (rng() < (1 - readability) * 0.55) t = COMPOSED;
  else if (rng() < (1 - readability) * 0.25) t = pick(MIXED, rng);
  else if (outcome === 'W') t = GOOD[bestTone(taste)];
  else if (outcome === 'OK') t = NEUTRAL;
  else if (['bold', 'tryhard', 'rude'].includes(tone)) t = BAD.push;
  else t = BAD[tone] || BAD.soft;
  return { pose: t.pose, expr: t.expr, emoji: t.emoji, text: subst(t.text, person), valence: t === NEUTRAL || t === COMPOSED ? 'neutral' : outcome === 'W' && !MIXED.includes(t) ? 'good' : MIXED.includes(t) ? 'mixed' : 'bad' };
}

/** The first read of someone's mood today. Reserved people give little away. */
export function vibeTell({ person, vibe, readability, rng = Math.random }) {
  const t = rng() < (1 - readability) * 0.5 ? COMPOSED : VIBE_TELL[vibe] || NEUTRAL;
  return { pose: t.pose, expr: t.expr, emoji: t.emoji, text: subst(t.text, person), valence: 'neutral' };
}
