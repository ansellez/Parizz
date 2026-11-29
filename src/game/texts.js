// Texting engine. People you have numbers for text you in the morning and answer your replies.
// A text exchange is two beats on the same day: their message and your reply, then a follow-up and your reply.
// Everything they say refers back to your history (rapport, plans) rather than starting fresh.
import { rateTone, outcomeFor, grants } from './scoring.js';
import { coachFor } from './coach.js';
import { ARCHETYPES } from './convos/index.js';
import { TEXT_COMMON, INVITE_TEXT } from './convos/common.js';
import { personTaste } from './people.js';
import { clampRapport } from './relations.js';
import { pick, shuffle } from './rng.js';

const TEXT_DELTA = { W: 10, OK: 3, ICK: -12 };

function allBeats(person) {
  return [...ARCHETYPES[person.archetype].texts, ...TEXT_COMMON];
}

/** Choose which beat they send next (never repeating until all have been used). */
export function pickTextRef(person, rel, rng = Math.random, { allowInvite = true, afterFirst = false } = {}) {
  const hasPlan = rel.meetup && rel.meetup.day > 0;
  if (allowInvite && afterFirst && rel.rapport >= 50 && !hasPlan && rng() < 0.75) return { id: INVITE_TEXT.id };
  const beats = allBeats(person);
  let unseen = beats.filter((b) => !rel.textSeen.includes(b.id));
  if (!unseen.length) { rel.textSeen = []; unseen = beats; }
  return { id: pick(unseen, rng).id };
}

export function beatByRef(person, ref) {
  if (ref.id === INVITE_TEXT.id) return INVITE_TEXT;
  return allBeats(person).find((b) => b.id === ref.id);
}

export function textView(person, rel, ref, playerName, rng = Math.random) {
  const arch = ARCHETYPES[person.archetype];
  const beat = beatByRef(person, ref);
  const vars = { name: person.name, me: playerName, fav: person.quirks.fav, week: person.quirks.week, place: arch.placeLabel };
  const fill = (s) => String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m).replace(/(^|(?<![.])[.?!]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase());
  return {
    line: fill(beat.line),
    choices: shuffle(beat.choices, rng).map((c) => ({ ...c, text: fill(c.text), _fill: fill })),
  };
}

/** Resolve your chosen text. Returns their reply and what changed; apply it with applyTextResult. */
export function answerText({ person, rel, choice, choices = null, plainOnly = false, rng = Math.random }) {
  const arch = ARCHETYPES[person.archetype];
  const fill = choice._fill || ((s) => s);
  const meter = rel.rapport;
  let outcome = outcomeFor(rateTone(personTaste(person), choice.tone, choice.q, meter));
  let reply, planned = false;
  if (choice.kind === 'meetup') {
    if (outcome === 'ICK') reply = choice.down;
    else if (grants(outcome, meter)) { reply = choice.yes; outcome = 'W'; planned = true; }
    else { reply = choice.no; outcome = 'OK'; }
  } else {
    reply = outcome === 'W' ? choice.up ?? pick(arch.voice.up, rng) : outcome === 'OK' ? choice.meh ?? pick(arch.voice.meh, rng) : choice.down ?? pick(arch.voice.down, rng);
  }
  const taste = personTaste(person);
  const coach = coachFor({
    tone: choice.tone, outcome, person, taste, meter, plainOnly,
    extra: choice.kind === 'meetup' ? [planned ? 'You asked for a plan when the connection was strong. That is the right time.' : outcome === 'ICK' ? 'Asking in a way that felt pushy cost you.' : 'The connection was not strong enough for a plan yet. Keep building it by text.'] : [],
    options: choices ? choices.map((c) => c.tone) : null,
    scoreOf: (tone) => rateTone(taste, tone, (choices || []).find((c) => c.tone === tone)?.q, meter),
  });
  return { outcome, tone: choice.tone, text: choice.text, reply: fill(reply), delta: TEXT_DELTA[outcome], planned, place: arch.placeLabel, coach };
}

export function applyTextResult(rel, beatId, res, day) {
  rel.rapport = clampRapport(rel.rapport + res.delta);
  rel.thread.push({ from: 'me', text: res.text, day }, { from: 'them', text: res.reply, day });
  if (rel.thread.length > 60) rel.thread = rel.thread.slice(-60);
  if (!rel.textSeen.includes(beatId)) rel.textSeen.push(beatId);
  if (res.outcome === 'ICK') rel.coldUntil = day + 1; // they go quiet for a day
  if (res.planned) rel.meetup = { day: day + 1, place: res.place };
  rel.textedDay = day;
}

/** Morning of a new day: contacts drift if ignored, and some text you first. Returns how many texts arrived. */
export function morningTexts(pool, getRel, day, playerName, rng = Math.random) {
  let n = 0;
  for (const person of pool.people) {
    const rel = getRel(person.id);
    if (!rel.number) continue;
    if (rel.textedDay < day - 1) rel.rapport = clampRapport(Math.max(15, rel.rapport - 2));
    if (rel.awaiting || rel.coldUntil > day || rel.rapport < 30 || rng() > 0.75) continue;
    const ref = pickTextRef(person, rel, rng, { allowInvite: false });
    const view = textView(person, rel, ref, playerName, rng);
    rel.thread.push({ from: 'them', text: view.line, day });
    rel.awaiting = { ref };
    n++;
  }
  return n;
}
