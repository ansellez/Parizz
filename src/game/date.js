// A date: four beats (arrival, something they love, something deeper, goodnight). The place you chose matters,
// so does the weather, and so does remembering what they told you. Returns Interest/Trust changes for the planner.
import { rateTone, outcomeFor } from './scoring.js';
import { personTaste } from './people.js';
import { ACTIVITIES, fitOf, dateBeats, DATE_REPLY, DATE_REMEMBERED } from './convos/dates.js';
import { topicBeat, voiceReply } from './convos/topics.js';
import { weatherMod, weatherBeat, WEATHER_WHY } from './weather.js';
import { SKILLS, skillShort } from './skills.js';
import { VIBE_MOD } from './approach.js';
import { voiceFor, interestsFor } from './traits.js';
import { ARCHETYPES } from './convos/index.js';
import { pick, shuffle } from './rng.js';

const EXPR = { W: 'happy', OK: 'neutral', ICK: 'cringe' };
const DELTA = { W: [8, 6], OK: [3, 3], ICK: [-10, -10] };
const OUTDOOR = ['seine', 'park', 'cafe', 'books'];

export function createDate({ person, activityId, playerName, interest, weather = 'cloudy', vibe = 'bright', plainOnly = false, rng = Math.random }) {
  const activity = ACTIVITIES[activityId];
  const fit = fitOf(person.archetype, activityId);
  const taste = personTaste(person);
  const voice = voiceFor(person);
  const arch = ARCHETYPES[person.archetype];
  const vars = { name: person.name, me: playerName, fav: person.quirks.fav };
  const tidy = (t) => t.replace(/(^|(?<![.])[.?!]\s+)([a-z])/g, (m, a2, b2) => a2 + b2.toUpperCase());
  const fill = (s) => tidy(String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m));
  const [arrival, middle, goodnight] = dateBeats({ activity, rng });
  // something they love (different for everyone), and for outdoor dates, the weather around you
  const topic = topicBeat(interestsFor(person)[Math.floor(rng() * 2)], rng, person);
  const beats = [arrival, topic];
  if (OUTDOOR.includes(activityId) && weather !== 'cloudy') beats.push(weatherBeat(weather));
  beats.push(middle, goodnight);
  let idx = 0, meter = interest, dI = 0, dT = 0, w = 0, ick = 0, remembered = false;
  let view = null;

  const prepare = () => {
    const b = beats[idx];
    view = { line: fill(b.line), choices: shuffle(b.choices, rng).map((c) => ({ ...c, text: fill(c.text) })) };
    return view;
  };
  prepare();

  const nudge = (c) => (VIBE_MOD[vibe]?.[c.tone] ?? 0) * 0.5 + weatherMod(weather, c.tone) + fit * 0.3;

  return {
    activity, fit,
    get step() { return idx + 1; },
    get total() { return beats.length; },
    get meter() { return meter; },
    current: () => view,

    choose(i) {
      const c = view.choices[i];
      const meterBefore = meter;
      const outcome = outcomeFor(rateTone(taste, c.tone, c.q, meter) + nudge(c) + (rng() - 0.5) * 1.0);
      let [di, dt] = DELTA[outcome];
      if (c.remember && outcome !== 'ICK') { dt += 4; di += 2; remembered = true; }
      dI += di; dT += dt; meter = Math.max(0, Math.min(100, meter + di));
      if (outcome === 'W') w++;
      if (outcome === 'ICK') ick++;
      const reply = c.remember && outcome === 'W' ? pick(DATE_REMEMBERED, rng)
        : c.voiceReply ? voiceReply(voice, c.tone, outcome) : pick(DATE_REPLY[c.tone]?.[outcome] ?? DATE_REPLY.flat[outcome], rng);

      // coaching: why it worked
      const name = skillShort(c.tone, plainOnly);
      const reasons = [];
      if (c.remember) reasons.push(outcome === 'ICK' ? 'Asking about something they told you is a great idea, but the moment was off.' : 'You remembered what they told you earlier. People feel valued when you listen.');
      const t = taste[c.tone] ?? 0;
      if (t >= 1.5) reasons.push(`People like ${person.name} (${arch.title.toLowerCase()}) really enjoy ${name.toLowerCase()}.`);
      else if (t <= -0.5) reasons.push(`People like ${person.name} (${arch.title.toLowerCase()}) are not big fans of ${name.toLowerCase()}.`);
      if (fit > 0) reasons.push(`They love this kind of place (${activity.name}), which lifts everything you say.`);
      else if (fit < 0) reasons.push(`This is not really their kind of place (${activity.name}), which makes everything a little harder.`);
      const wm = weatherMod(weather, c.tone);
      if (Math.abs(wm) >= 0.3 && WEATHER_WHY[weather]) reasons.push(wm > 0 ? WEATHER_WHY[weather] : `The ${weather} made this style a little harder today.`);
      if (c.tone === 'neg') reasons.push(meterBefore >= 45 ? 'You had built enough rapport for a friendly tease.' : 'A tease is a risk until the connection is warm.');
      if (c.voiceReply && outcome !== 'ICK') reasons.push('Showing real interest in what they love shows you were listening.');
      if (!reasons.length) reasons.push(outcome === 'W' ? SKILLS[c.tone].works : SKILLS[c.tone].fails);
      let better = null;
      if (outcome !== 'W') {
        const base = (o) => rateTone(taste, o.tone, o.q, meterBefore) + nudge(o);
        const top = view.choices.filter((o) => o !== c).sort((x, y) => base(y) - base(x))[0];
        if (top && base(top) - base(c) >= 0.8) better = skillShort(top.tone, plainOnly);
      }
      const coach = { verdict: outcome, skill: name, tone: c.tone, reasons: reasons.slice(0, 3), better };
      return { outcome, tone: c.tone, text: c.text, reply, expr: EXPR[outcome], remembered: !!(c.remember && outcome !== 'ICK'), coach };
    },

    advance() {
      idx++;
      return idx < beats.length ? prepare() : null;
    },

    /** Final changes: the activity fit is applied on top of how the conversation went. */
    summary() {
      return { dInterest: dI + fit * 6, dTrust: dT + fit * 4, fit, w, ick, remembered };
    },
  };
}
