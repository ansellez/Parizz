// Pure scoring. Appearance NEVER reaches this file: it only sees tones and taste numbers.
// (scripts/check.mjs fails if anything in src/game imports avatar code.)
//
// Every reply you can pick has a TONE. Each person has a taste for each tone, so the same line can
// land perfectly with one person and badly with another. Playful teasing ("neg") and banter can win,
// but only for people who enjoy them, and teasing works better once there's some rapport.

export const TONES = ['warm', 'curious', 'banter', 'neg', 'bold', 'flat', 'tryhard', 'rude'];

export const TONE_INFO = {
  warm: { icon: '💛', label: 'sincere' },
  curious: { icon: '🤔', label: 'curious' },
  banter: { icon: '😄', label: 'banter' },
  neg: { icon: '😏', label: 'playful tease' },
  bold: { icon: '🔥', label: 'bold' },
  flat: { icon: '😐', label: 'low effort' },
  tryhard: { icon: '🎭', label: 'pickup line' },
  rude: { icon: '💢', label: 'harsh' },
};

export const START_METER = 20;

/** How well a tone lands: higher is better. `q` is the line's own quality (-1..+1, set by the writer). */
export function rateTone(taste, tone, q, meter, { rating = 5, confidence = 50 } = {}) {
  let s = (taste[tone] ?? 0) + (q || 0);
  if (tone === 'neg') s += meter >= 45 ? 1 : meter <= 15 ? -1 : 0; // teasing needs rapport
  if (tone === 'bold') s += meter >= 35 ? 0.5 : -0.5;
  const hard = Math.max(0, rating - 5);
  if (s > 0) s -= hard * 0.3; // higher ratings are harder to impress
  if (hard && confidence < 50) s -= hard * ((50 - confidence) / 50) * 0.8; // low confidence hurts most against high ratings
  return s;
}

/** Higher ratings are also less forgiving: the line between "fine" and "ICK" moves up. */
export const outcomeFor = (score, rating = 5) => (score >= 2 ? 'W' : score >= -0.5 + Math.max(0, rating - 5) * 0.2 ? 'OK' : 'ICK');

export function deltaFor(outcome, tone, isEvent = false) {
  let d = outcome === 'W' ? (['banter', 'neg', 'bold'].includes(tone) ? 22 : 20) : outcome === 'OK' ? (tone === 'flat' ? 1 : 6) : tone === 'rude' ? -22 : -18;
  if (isEvent) d = Math.round(d * 0.75);
  return d;
}

export const clampMeter = (m) => Math.max(0, Math.min(100, m));

/** 'connect' = they really like you, 'friend' = warm but not there yet, 'flop' = it didn't click. */
export function tierFor(meter) {
  if (meter >= 70) return 'connect';
  if (meter >= 40) return 'friend';
  return 'flop';
}

// A phone number (or a plan) only happens if the vibe is good enough.
export function grants(outcome, meter) {
  return (outcome === 'W' && meter >= 55) || (outcome === 'OK' && meter >= 75);
}
