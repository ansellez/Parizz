// The learning layer. Every reply tone is a real social skill. This file names the skills (jargon with a plain-English
// meaning next to it), gives one-line lessons, and turns a chat or a day into advice. Nothing here touches appearance.
//
// plainOnly = true (Settings: "Plain English only") hides the jargon and shows just the plain meaning.

export const SKILLS = {
  warm: {
    name: 'Validation', plain: 'showing you really value what they said', icon: '💛',
    works: 'Sincere warmth works once there is a bit of rapport.',
    fails: 'Too much sincerity too early can feel heavy. Build a little rapport first.',
  },
  curious: {
    name: 'Qualifying', plain: 'asking about their world so they feel seen', icon: '🤔',
    works: 'Curious questions make people feel interesting. This is the most reliable skill.',
    fails: 'Questions land badly when they feel like an interview. Share something back too.',
  },
  banter: {
    name: 'Banter', plain: 'playful back-and-forth', icon: '😄',
    works: 'Playful, shared humour builds fast rapport, especially with people in a playful mood.',
    fails: 'Banter is a bad fit when someone is tired or serious. Read their mood first.',
  },
  neg: {
    name: 'Neg', plain: 'a light, friendly tease', icon: '😏',
    works: 'A friendly tease works when there is already warmth, and it is never an insult.',
    fails: 'A tease before any rapport just sounds rude. Warmth first, teasing second.',
  },
  bold: {
    name: 'Escalation', plain: 'making a clear, confident move', icon: '🔥',
    works: 'A clear, confident ask works when the connection is already there.',
    fails: 'Moving too fast, or with someone who is out of reach for now, feels pushy.',
  },
  flat: {
    name: 'Low investment', plain: 'short replies that give them nothing to work with', icon: '😐',
    works: 'Keeping it short can be calm, but it rarely builds anything.',
    fails: 'One-word replies give the other person nothing to respond to.',
  },
  tryhard: {
    name: 'Try-hard energy', plain: 'performing for approval instead of connecting', icon: '🎭',
    works: 'A cheesy line can land if it is clearly a joke and you are laughing too.',
    fails: 'Lines and bragging read as performing. Being curious beats being impressive.',
  },
  rude: {
    name: 'Disrespect', plain: 'being harsh or dismissive', icon: '💢',
    works: '',
    fails: 'Being rude never works, and it is not okay. Treat everyone with basic respect.',
  },
};

/** Game words used in lessons. Each has a plain-English meaning. */
export const JARGON = [
  { term: 'Set', plain: 'a person or group you could approach' },
  { term: 'Opener', plain: 'the first thing you say to start a conversation' },
  { term: 'Hook', plain: 'when your opener earns you a real conversation, not just a polite reply' },
  { term: 'Qualifying', plain: 'asking about someone so they feel seen and can show who they are' },
  { term: 'Neg', plain: 'a light, friendly tease. It only works with warmth. It is never an insult' },
  { term: 'DHV (demonstrating higher value)', plain: 'showing something interesting about your life through a story, not a boast' },
  { term: 'Escalation', plain: 'making the next step clear, like asking for a number or a date' },
  { term: 'Rapport', plain: 'the comfortable feeling that you are on the same side' },
  { term: 'Calibration', plain: 'noticing how someone reacts and adjusting what you do next' },
  { term: 'Frame', plain: 'the calm, confident way you hold yourself, even when things are awkward' },
  { term: 'Soft close', plain: 'asking for a number or a plan in a low-pressure way, so a no is easy to give' },
  { term: 'State', plain: 'your mood in the moment. Relaxed and curious beats nervous and performing' },
  { term: 'Approach anxiety', plain: 'the nervous feeling before you talk to someone. It shrinks every time you do it' },
  { term: 'Congruence', plain: 'when your words, tone and body language all match' },
];

/** "Qualifying (asking about their world...)" or, in plain-English-only mode, just the meaning. */
export const skillLabel = (tone, plainOnly = false) => {
  const s = SKILLS[tone] || SKILLS.flat;
  return plainOnly ? s.plain : `${s.name} (${s.plain})`;
};

/** A short name for a skill: the jargon, or the plain meaning in plain-English-only mode. */
export const skillShort = (tone, plainOnly = false) => {
  const s = SKILLS[tone] || SKILLS.flat;
  return plainOnly ? s.plain : s.name;
};

const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/** Count tones used: { tone: { n, w, ick } }. */
export const emptyStats = () => Object.fromEntries(Object.keys(SKILLS).map((k) => [k, { n: 0, w: 0, ick: 0 }]));
export function addStats(into, from) {
  for (const k of Object.keys(SKILLS)) {
    const a = into[k] || (into[k] = { n: 0, w: 0, ick: 0 }), b = from?.[k];
    if (b) { a.n += b.n; a.w += b.w; a.ick += b.ick; }
  }
  return into;
}

/** One line of advice after a chat, from what actually happened. */
export function insightFor({ toneStats = {}, ended = false, pushed = false, vibe = 'bright', gotNumber = false, w = 0, ick = 0 }, plainOnly = false) {
  if (pushed) return 'You kept going after a no. Respecting a no is the one rule that is never up for debate, and it is what makes people trust you.';
  if (ended) return 'Two bad moments in a row ended it. After each reply, check their body language and change what you are doing.';
  const entries = Object.entries(toneStats);
  const best = entries.filter(([, v]) => v.w > 0).sort((a, b) => b[1].w - a[1].w)[0];
  const worst = entries.filter(([, v]) => v.ick > 0).sort((a, b) => b[1].ick - a[1].ick)[0];
  if (best && worst && best[0] !== worst[0]) {
    return `${cap(skillShort(best[0], plainOnly))} landed. ${SKILLS[best[0]].works} ${cap(skillShort(worst[0], plainOnly))} did not: ${SKILLS[worst[0]].fails.charAt(0).toLowerCase()}${SKILLS[worst[0]].fails.slice(1)}`;
  }
  if (best) return `${cap(skillShort(best[0], plainOnly))} landed best. ${SKILLS[best[0]].works}`;
  if (worst) return `${cap(skillShort(worst[0], plainOnly))} fell flat. ${SKILLS[worst[0]].fails}`;
  if (gotNumber) return 'You asked at a good moment. Asking softly (a soft close) makes it easy for them to say yes or no.';
  const tips = {
    playful: 'They were in a playful mood today, so banter and teasing would have worked best.',
    serious: 'They were in a serious mood today, so sincere and curious replies would have worked best.',
    tired: 'They were tired today, so gentle and low-key replies would have worked best.',
    bright: 'They were in a bright mood, so almost anything friendly works. Use that to practise something new.',
  };
  return `Nothing stood out this time. ${tips[vibe] || tips.bright}`;
}

/** The lesson for the day: the skill you used most and how it went. */
export function lessonOfDay(statsToday, plainOnly = false) {
  const rows = Object.entries(statsToday).filter(([, v]) => v.n > 0);
  if (!rows.length) return null;
  const used = rows.sort((a, b) => b[1].n - a[1].n)[0];
  const [tone, v] = used;
  const rate = Math.round((v.w / v.n) * 100);
  const good = rows.filter(([, x]) => x.w > 0).sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n)[0];
  let text = `You leaned on ${skillShort(tone, plainOnly)} the most (${v.n === 1 ? '1 reply' : v.n + ' replies'}, ${rate}% great).`;
  if (good && good[0] !== tone) text += ` ${cap(skillShort(good[0], plainOnly))} did better for you, so try more of it.`;
  else if (v.ick > v.w) text += ` ${SKILLS[tone].fails}`;
  else if (v.w > 0) text += ` ${SKILLS[tone].works}`;
  else text += ' Try mixing in a different skill next time and see what lands.';
  return text;
}

/** The Playbook table: one row per skill with your own record. */
export function playbookRows(stats) {
  return Object.entries(SKILLS).map(([tone, s]) => {
    const v = stats?.[tone] || { n: 0, w: 0, ick: 0 };
    return { tone, ...s, n: v.n, w: v.w, ick: v.ick, rate: v.n ? Math.round((v.w / v.n) * 100) : null };
  });
}
