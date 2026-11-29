// In-person conversation engine. After a successful approach you have a short chat (about 3 beats):
// each reply is answered in character, body language shows how it landed, and the next topic follows on.
// Who you're talking to decides how each tone lands (see scoring.js); people remember what happened.
// A clear "no" (two bad moments in a row) ends the conversation, and pushing after one is never rewarded.
import { rateTone, outcomeFor, deltaFor, clampMeter, tierFor, grants } from './scoring.js';
import { ARCHETYPES } from './convos/index.js';
import { callbackBeat, closerBeat, EVENTS, CONNECTORS } from './convos/common.js';
import { FRIEND_ROLES, FRIEND_VOICE } from './convos/groups.js';
import { CLUB_BEATS, VIP_BEATS, PERFORMER_BEATS, maskNoise } from './convos/club.js';
import { personTaste } from './people.js';
import { voiceFor, interestsFor } from './traits.js';
import { topicBeat, voiceReply, INTERESTS } from './convos/topics.js';
import { weatherMod, weatherBeat, WEATHER_WHY } from './weather.js';
import { VIBE_MOD } from './approach.js';
import { expressivenessOf, subst } from './approach.js';
import { tellFor, vibeTell } from './body.js';
import { pick, shuffle } from './rng.js';
import { emptyStats, SKILLS, skillShort } from './skills.js';
import { coachFor } from './coach.js';

// Capitalise the first letter of a sentence (filled-in phrases like {week} may start lowercase).
const tidy = (t) => t.replace(/(^|(?<![.])[.?!]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase());

const EXPR = { W: 'happy', OK: 'neutral', ICK: 'cringe' };
const PUSHY = ['bold', 'tryhard', 'rude', 'neg'];
const START = { hook: 30, polite: 18 };

/** Points for remembering something they told you in an earlier chat. */
export const refPoints = (rating) => Math.max(2, Math.round(rating * 0.8));
const REF_LINES = (noun) => [
  `Last time you told me how much you love ${noun}. Have you found anything new lately?`,
  `You mentioned ${noun} when we met. I kept thinking about it. How is that going?`,
  `Wait, you're the ${noun} person, right? You told me about it last time. What's new?`,
];

// The VIP room: you can ask once the chat is going well. How much connection she needs depends on how choosy she is.
export const VIP_OFFER_MIN = 40;
export const vipNeed = (rating) => 55 + (rating - 5) * 2.5;
const VIP_YES = {
  dry: "Hm. It is too loud in here. Fine, a quieter spot sounds good. Lead the way.",
  bubbly: "Ooh, yes! It's so loud in here. Let's go!",
  shy: "Um... yes. I'd like that. It is really loud out here.",
  smooth: "I thought you'd never ask. Somewhere quieter sounds perfect.",
  blunt: "Yes. Honestly, I can't hear a thing out here. Let's go.",
};
const VIP_NO = {
  dry: "That's kind, but I'm happy right here. Maybe another night.",
  bubbly: "Aw, thank you! But I'm having too much fun out here. Maybe another time!",
  shy: "Thank you for asking, but I think I'd rather stay out here for now.",
  smooth: "Tempting. But not tonight. Ask me again some other time.",
  blunt: "No, thanks. I'd like to stay out here. Nothing personal.",
};

/**
 * approach: { outcome: 'hook' | 'polite' } from the opener. friend: { role } if she's with someone.
 * Returns the conversation; call current() / choose(i) / advance(prevOutcome) / summary().
 */
export function createConvo({ person, rel, playerName, day, rng = Math.random, rating = 5, confidence = 50, approach = null, friend = null, venue = 'street', vibe = 'bright', meterStart = null, weather = 'cloudy', plainOnly = false }) {
  const club = venue === 'club'; // loud and short: some words are drowned out, so body language matters more
  const quiet = venue === 'vip'; // the VIP room: no noise, deeper questions, easier to read each other
  const arch = ARCHETYPES[person.archetype];
  const taste = personTaste(person);
  const voice = voiceFor(person);
  const first = rel.met === 0;
  const meetupToday = !!(rel.meetup && rel.meetup.day === day);
  const readability = Math.min(1, expressivenessOf(person) + Math.min(0.3, rel.met * 0.1) + (club ? 0.2 : 0) + (quiet ? 0.3 : 0)); // easier to read each time you meet
  const vars = { name: person.name, me: playerName, fav: person.quirks.fav, week: person.quirks.week, place: arch.placeLabel };
  const fill = (s) => subst(tidy(String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m)), person);

  // Returning: bring up the memory they've mentioned the least (leaning toward awkward ones: people remember those).
  let memory = null;
  if (!first && rel.memories.length) {
    const minUsed = Math.min(...rel.memories.map((m) => m.used || 0));
    const fresh = rel.memories.filter((m) => (m.used || 0) === minUsed);
    memory = fresh.find((m) => m.bad && rng() < 0.5) || pick(fresh, rng);
    memory.used = (memory.used || 0) + 1;
  }

  let meter = meterStart != null ? meterStart : first ? START[approach?.outcome] ?? 20 : clampMeter(Math.round(20 + (rel.rapport - 20) * 0.7) + (meetupToday ? 12 : 0));
  const startMeter = meter;
  let conf = confidence;

  // ---- build the beats for this meeting (about three)
  const beats = [];
  let usedBeatIds = [];
  if (friend) beats.push({ ...FRIEND_ROLES[friend.role], kind: 'friend', friendRole: friend.role });
  // Their own interests drive the conversation, so everyone talks about different things.
  const interests = interestsFor(person);
  const nextTopic = () => {
    const id = interests.find((i) => !rel.seen.includes('topic-' + i) && !usedBeatIds.includes('topic-' + i)) || interests[Math.floor(rng() * interests.length)];
    usedBeatIds.push('topic-' + id);
    return { ...topicBeat(id, rng, person), kind: 'talk' };
  };
  if (quiet) {
    beats.push(...shuffle(VIP_BEATS, rng).slice(0, 1).map((b) => ({ ...b, kind: 'talk' })));
    beats.push(nextTopic());
  } else if (club) {
    if (!first) beats.push({ ...callbackBeat({ memory, meetup: meetupToday, rng }), kind: 'talk' });
    beats.push(...shuffle(person.venue === 'stage' ? PERFORMER_BEATS : CLUB_BEATS, rng).slice(0, 1).map((b) => ({ ...b, kind: 'talk' })));
    beats.push(nextTopic());
  } else if (first) {
    beats.push(nextTopic());
    const flavour = shuffle([1, 2, 3], rng)[0];
    beats.push({ ...arch.intro[flavour], kind: 'talk' });
  } else {
    beats.push({ ...callbackBeat({ memory, meetup: meetupToday, rng }), kind: 'talk' });
    const unseen = arch.later.filter((b) => !rel.seen.includes(b.id));
    if (unseen.length && rng() < 0.5) { usedBeatIds.push(unseen[0].id); beats.push({ ...unseen[0], kind: 'talk' }); }
    else beats.push(nextTopic());
  }
  // something real to talk about: today's weather (more often when it is dramatic), otherwise a random street event
  if (!club && !quiet) {
    const wChance = weather === 'cloudy' ? 0.25 : 0.55;
    if (rng() < wChance) { const wb = weatherBeat(weather); usedBeatIds.push(wb.id); beats.splice(Math.min(beats.length, 1), 0, { ...wb, kind: 'talk', weatherBeat: true }); }
    else if (rng() < 0.3) beats.splice(Math.min(beats.length, 1 + Math.floor(rng() * 2)), 0, { ...pick(EVENTS, rng), kind: 'event' });
  }
  // They remember what they told you. If you bring it up again, that is rewarded.
  if (!first) {
    const seenTopics = (rel.seen || []).filter((x) => x.startsWith('topic-')).map((x) => x.slice(6)).filter((id) => INTERESTS[id]);
    const target = beats.find((b) => b.kind === 'talk' && !b.closer && b.choices && b.choices.length);
    if (seenTopics.length && target) {
      const id = pick(seenTopics, rng);
      const refCh = { tone: 'curious', text: pick(REF_LINES(INTERESTS[id].noun), rng), q: 1.2, voiceReply: true, ref: true, refInterest: id };
      const slot = ['flat', 'tryhard', 'rude'].map((t) => target.choices.findIndex((c) => c.tone === t)).find((i) => i >= 0);
      target.choices = target.choices.map((c, i) => (i === (slot ?? target.choices.length - 1) ? refCh : c));
    }
  }
  const futureMeetup = rel.meetup && rel.meetup.day > day;
  const closerKind = !rel.number ? 'number' : futureMeetup ? 'bye' : 'meetup';
  beats.push({ ...closerBeat({ kind: closerKind, rng }), kind: 'talk', closer: true });

  // ---- state
  let idx = 0, w = 0, ick = 0, events = 0, gotNumber = false, setMeetup = false;
  let prevOutcome = null, ended = false, pushed = false, confDelta = 0, friendWon = null;
  let vipAsked = false, vipAccepted = false, referenced = 0;
  const toneStats = emptyStats(); // how each skill (tone) went, for the lessons
  const memories = [];
  let view = null;

  function prepare(prev) {
    const b = beats[idx];
    const connector = prev && b.kind === 'talk' ? pick(CONNECTORS[prev], rng) : '';
    view = {
      kind: b.kind,
      line: connector + (club && b.kind === 'talk' && !b.closer ? maskNoise(fill(b.line), rng) : fill(b.line)),
      closer: !!b.closer,
      speaker: b.kind === 'friend' ? FRIEND_ROLES[b.friendRole].label : null,
      choices: shuffle(b.choices, rng).map((c) => ({ ...c })),
    };
    view.choices.forEach((c) => { c.text = fill(c.text); });
    return view;
  }
  prepare(null);

  return {
    get meter() { return meter; },
    get step() { return Math.min(idx + 1, beats.length); },
    get total() { return beats.length; },
    get done() { return idx >= beats.length || ended; },
    get first() { return first; },
    current: () => view,

    /** The tell as the chat begins: warm if the approach hooked them, guarded if it was merely polite. */
    openingTell() {
      // the first read is how they feel today (playful, serious, tired, bright)
      return vibeTell({ person, vibe, readability, rng });
    },

    choose(i) {
      const c = view.choices[i];
      const isEvent = view.kind === 'event', isFriend = view.kind === 'friend';
      const useTaste = isFriend ? FRIEND_ROLES[view.friendRole]?.taste ?? taste : taste;
      // everything that nudges the score except the random part: these are the "reasons" shown in the coaching
      const nudge = (o) => (isFriend ? 0 : (VIBE_MOD[vibe]?.[o.tone] ?? 0) + weatherMod(weather, o.tone) + (quiet ? 0.3 : 0) + (o.ref ? 1.6 : 0));
      const base = (o) => rateTone(useTaste, o.tone, o.q, meter, isFriend ? {} : { rating, confidence: conf }) + nudge(o);
      const preScore = base(c);
      const meterBefore = meter;
      const mood = isFriend ? 0 : nudge(c) + (rng() - 0.5) * 1.6; // how they feel today and the weather, plus real randomness
      let outcome = outcomeFor(rateTone(useTaste, c.tone, c.q, meter, isFriend ? {} : { rating, confidence: conf }) + mood, isFriend ? 5 : rating);
      let reply;
      let achieved = null;
      if (c.kind === 'number' || c.kind === 'meetup') {
        if (outcome === 'ICK') reply = c.down;
        else if (grants(outcome, meter)) {
          reply = c.yes; outcome = 'W'; achieved = c.kind;
          if (c.kind === 'number') gotNumber = true; else setMeetup = true;
        } else { reply = c.no; outcome = 'OK'; }
      } else {
        const voice = isFriend ? FRIEND_VOICE : arch.voice;
        const voiceOf = voiceFor(person);
        if (c.voiceReply) reply = voiceReply(voiceOf, c.tone, outcome); // personal topics: they answer in their own voice
        else reply = outcome === 'W' ? c.up ?? pick(voice.up, rng) : outcome === 'OK' ? c.meh ?? pick(voice.meh, rng) : c.down ?? pick(voice.down, rng);
      }

      // A clear "no": two bad moments in a row ends it, and pushing after the first is never rewarded.
      let boundary = null;
      if (!isFriend && outcome === 'ICK' && prevOutcome === 'ICK') {
        ended = true;
        pushed = PUSHY.includes(c.tone);
        boundary = pushed ? "I told you I wasn't interested. I'm going to go now. Please don't follow me." : "I think I'm going to head off. Take care.";
        reply = boundary;
      }

      let delta = isFriend ? (outcome === 'W' ? 10 : outcome === 'OK' ? 2 : -12) : deltaFor(outcome, c.tone, isEvent);
      if (c.ref && outcome !== 'ICK') { delta += 8; referenced++; confDelta += 3; } // they notice you remembered
      meter = clampMeter(meter + delta);
      if (isFriend) friendWon = outcome === 'W';
      if (!isFriend) {
        if (outcome === 'W') { w++; conf = Math.min(100, conf + 2); confDelta += 2; }
        if (outcome === 'ICK') { ick++; conf = Math.max(0, conf - 4); confDelta -= 4; }
        if (pushed) confDelta -= 6;
        if (gotNumber && achieved === 'number') confDelta += 5;
      }
      if (isEvent) events++;
      if (!isFriend && !isEvent && toneStats[c.tone]) { const ts = toneStats[c.tone]; ts.n++; if (outcome === 'W') ts.w++; if (outcome === 'ICK') ts.ick++; }
      if (c.recall && (outcome === 'W' || outcome === 'ICK')) {
        const line = outcome === 'ICK' ? c.recall.down : c.recall.up;
        if (line) memories.push({ tag: c.tag || '', line: fill(line), bad: outcome === 'ICK', used: 0 });
      }
      prevOutcome = isFriend ? prevOutcome : outcome;
      // ---- coaching: why it did or didn't work
      let coach = null;
      if (!isFriend && !isEvent) {
        const sk = SKILLS[c.tone];
        const name = skillShort(c.tone, plainOnly);
        const reasons = [];
        if (c.ref) reasons.push(outcome === 'ICK' ? 'You brought up something they told you before, which is a great idea, but the moment was off.' : 'You remembered what they told you last time. People feel valued when you listen, so this earns bonus points.');
        if (person.venue === 'stage' && ['curious', 'warm'].includes(c.tone) && outcome !== 'ICK') reasons.push('Performers are people with a craft. Asking about the work and the effort behind it shows respect.');
        if (person.venue === 'stage' && ['tryhard', 'bold'].includes(c.tone) && outcome !== 'W') reasons.push('Lines about how a performer looks make them feel like part of the show instead of a person. Talk to the person.');
        const t = useTaste[c.tone] ?? 0;
        if (t >= 1.5) reasons.push(`People like ${person.name} (${arch.title.toLowerCase()}) really enjoy ${name.toLowerCase()}.`);
        else if (t <= -0.5) reasons.push(`People like ${person.name} (${arch.title.toLowerCase()}) are not big fans of ${name.toLowerCase()}.`);
        const vm = VIBE_MOD[vibe]?.[c.tone] ?? 0;
        if (Math.abs(vm) >= 0.5) reasons.push(vm > 0 ? `They were in a ${vibe} mood today, and this kind of reply suits that mood.` : `They were in a ${vibe} mood today, and this kind of reply clashes with it.`);
        const wm = weatherMod(weather, c.tone);
        if (Math.abs(wm) >= 0.3 && WEATHER_WHY[weather]) reasons.push(wm > 0 ? WEATHER_WHY[weather] : `The ${weather === 'rain' ? 'rainy' : weather} weather made this style a little harder today.`);
        if (c.tone === 'neg') reasons.push(meterBefore >= 45 ? 'You had built enough rapport for a friendly tease.' : meterBefore <= 15 ? 'A tease needs some warmth first, and the connection was still cold.' : 'A tease is a risk until the connection is warm.');
        if (c.tone === 'bold' && !c.kind) reasons.push(meterBefore >= 35 ? 'The connection was strong enough for a bold move.' : 'It was too early for a bold move because the connection was not there yet.');
        if (c.kind === 'number' || c.kind === 'meetup') reasons.push(achieved ? `You asked when the connection was strong (${meterBefore}%). That is exactly the right time.` : outcome === 'ICK' ? 'Asking in a way that felt pushy cost you.' : `The connection (${meterBefore}%) was not strong enough yet. About 55% or more is needed for a yes, so keep building it and ask later.`);
        if (rating >= 7 && outcome !== 'W') reasons.push('Higher-rated people are choosier, so the bar for impressing them is higher.');
        if (rating >= 7 && conf < 40) reasons.push(`Your confidence (${conf}) is low, which hurts most against choosy people. Winning chats raises it.`);
        if (c.voiceReply && !c.ref && outcome !== 'ICK') reasons.push('Showing real interest in what they love shows you were listening.');
        if (!reasons.length) reasons.push(outcome === 'W' ? sk.works : sk.fails);
        // what would have landed better here
        let better = null;
        if (outcome !== 'W') {
          const options = view.choices.filter((o) => o !== c && !o.kind);
          const top = options.sort((x, y) => base(y) - base(x))[0];
          if (top && base(top) - preScore >= 0.8) better = skillShort(top.tone, plainOnly);
        }
        coach = { verdict: outcome, skill: name, tone: c.tone, reasons: reasons.slice(0, 3), better };
      }
      if (isFriend || isEvent) {
        coach = coachFor({
          tone: c.tone, outcome, person, taste: useTaste, meter: meterBefore, plainOnly, weather: 'cloudy',
          extra: [isFriend ? (outcome === 'W' ? 'Friends are protective. Being friendly and respectful to them wins them over, and that helps you with her.' : 'Friends are protective. How you treat them is part of how you are judged.') : 'A surprise shows how you handle yourself. Staying calm and playful works best.'],
          options: view.choices.map((o) => o.tone), scoreOf: (tone) => rateTone(useTaste, tone, view.choices.find((o) => o.tone === tone)?.q, meterBefore),
        });
      }
      const tell = isFriend || isEvent ? null : tellFor({ person, taste, outcome, tone: c.tone, readability, rng });
      return { outcome, tone: c.tone, text: c.text, reply: club && !achieved ? maskNoise(fill(reply), rng, 0.2) : fill(reply), delta, meter, expr: EXPR[outcome], isEvent, isFriend, achieved, tell, ended, pushed, coach, referenced: !!(c.ref && outcome !== 'ICK') };
    },

    /** Move on to the next beat. Returns its view, or null when the conversation is over. */
    advance(prev) {
      if (ended) return null;
      idx++;
      return idx < beats.length ? prepare(prev) : null;
    },

    /** Could you offer the quiet VIP room now? Only in the club, only if the chat is going well, and never after a no. */
    canInviteVip() { return club && !ended && !vipAsked && meter >= VIP_OFFER_MIN; },

    /**
     * Ask her to the VIP room. It is her choice: she says yes only if the connection is real (and higher-rated people
     * are choosier). A "no" is just a no, with no penalty. Asking again after a no is pushing: she leaves.
     */
    askVip() {
      if (!club || ended) return { accepted: false, asked: false, reply: '', pushed: false, meter };
      if (vipAsked) { // asked again after a no (or a yes): pushing
        ended = true; pushed = true;
        meter = clampMeter(meter - 25); confDelta -= 6;
        return { accepted: false, asked: true, pushed: true, ended: true, meter, reply: "I already gave you my answer. I'm going to go now. Please don't follow me." };
      }
      vipAsked = true;
      const need = vipNeed(rating);
      const nerves = voiceFor(person) === 'shy' ? -6 : voiceFor(person) === 'smooth' ? 3 : 0;
      vipAccepted = meter + nerves + (rng() - 0.5) * 8 >= need && w >= 1;
      if (!vipAccepted) meter = clampMeter(meter - 3);
      const v = voiceFor(person);
      const reply = vipAccepted ? VIP_YES[v] : VIP_NO[v];
      return { accepted: vipAccepted, asked: true, pushed: false, ended: false, meter, reply: fill(reply) };
    },

    summary() {
      return { referenced, toneStats, vipAsked, vipAccepted, vipOk: club && !ended && !vipAsked && meter >= VIP_OFFER_MIN, meter, startMeter, tier: tierFor(meter), w, ick, events, gotNumber, setMeetup, memories, usedBeatIds, first, closerKind, ended, pushed, confDelta, friendWon, rating, vibe, voice: voiceFor(person) };
    },
  };
}
