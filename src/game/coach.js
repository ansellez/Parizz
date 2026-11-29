// Coaching: a plain explanation of why a reply, opener or text worked (or did not). Shared by openers, texts, group and
// event moments. (Normal in-chat replies build theirs in convo.js, which also knows about references and closers.)
// Pure rules: nothing here touches appearance.
import { SKILLS, skillShort } from './skills.js';
import { VIBE_MOD } from './approach.js';
import { weatherMod, WEATHER_WHY } from './weather.js';
import { ARCHETYPES } from './convos/index.js';

const MOOD_WHY = {
  open: 'They looked relaxed and open, which makes people more receptive to a new voice.',
  busy: 'They were busy with their phone or headphones. Busy people shut down anything bold or playful, and only a short, respectful opener gets through.',
  closed: 'They had their arms crossed and were angled away. Closed-off people are the hardest to start with, so only a very gentle opener works.',
};

/**
 * Build a coaching note. `scoreOf(tone)` (optional) scores any tone the same way the game did, so the note can say which
 * of the other options would have landed better. `options` is the list of tones that were on offer.
 */
export function coachFor({ tone, outcome, person, taste, meter = 20, rating = 5, conf = 50, vibe = null, weather = 'cloudy', mood = null, wary = false, plainOnly = false, extra = [], options = null, scoreOf = null }) {
  const sk = SKILLS[tone] || SKILLS.flat;
  const name = skillShort(tone, plainOnly);
  const arch = ARCHETYPES[person.archetype];
  const reasons = [...extra];
  if (mood && (mood !== 'open' || outcome === 'ICK' || outcome === 'W')) reasons.push(MOOD_WHY[mood]);
  const t = taste?.[tone] ?? 0;
  if (t >= 1.5) reasons.push(`People like ${person.name} (${arch.title.toLowerCase()}) really enjoy ${name.toLowerCase()}.`);
  else if (t <= -0.5) reasons.push(`People like ${person.name} (${arch.title.toLowerCase()}) are not big fans of ${name.toLowerCase()}.`);
  const vm = vibe ? VIBE_MOD[vibe]?.[tone] ?? 0 : 0;
  if (Math.abs(vm) >= 0.5) reasons.push(vm > 0 ? `They were in a ${vibe} mood today, and this kind of reply suits that mood.` : `They were in a ${vibe} mood today, and this kind of reply clashes with it.`);
  const wm = weatherMod(weather, tone);
  if (Math.abs(wm) >= 0.3 && WEATHER_WHY[weather]) reasons.push(wm > 0 ? WEATHER_WHY[weather] : `The ${weather} made this style a little harder today.`);
  if (tone === 'neg') reasons.push(meter >= 45 ? 'You had built enough rapport for a friendly tease.' : 'A tease is a risk until the connection is warm.');
  if (tone === 'bold') reasons.push(meter >= 35 ? 'The connection was strong enough for a bold move.' : 'It was early for a bold move because the connection was not there yet.');
  if (wary) reasons.push('They remember you pushing last time, so they were wary.');
  if (rating >= 7 && outcome !== 'W') reasons.push('Higher-rated people are choosier, so the bar for impressing them is higher.');
  if (rating >= 7 && conf < 40) reasons.push(`Your confidence (${conf}) is low, which hurts most against choosy people. Winning chats raises it.`);
  if (!reasons.length) reasons.push(outcome === 'W' ? sk.works : sk.fails);
  let better = null;
  if (outcome !== 'W' && scoreOf && options) {
    const me = scoreOf(tone);
    const top = options.filter((o) => o !== tone).sort((a, b) => scoreOf(b) - scoreOf(a))[0];
    if (top && scoreOf(top) - me >= 0.8) better = skillShort(top, plainOnly);
  }
  return { verdict: outcome, skill: name, tone, reasons: reasons.slice(0, 3), better };
}
