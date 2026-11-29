// Approaching a "set": she's with a friend, and the friend can help or block you. Win them over and the
// conversation starts warmer; get on their wrong side and it gets harder.
import { ch } from './common.js';
import { mulberry32 } from '../rng.js';

export const FRIEND_ROLES = {
  protective: {
    label: 'a protective friend',
    taste: { warm: 2.5, curious: 2, banter: 0.5, neg: -1.5, bold: -1, flat: -0.5, tryhard: -2, rude: -3 },
    line: "Hm. And who are you, exactly? We were in the middle of something.",
    choices: [
      ch('warm', "You're right, sorry to barge in. I'm {me}. I'll keep it short.", "Okay. That's polite, at least. Go on.", "Hm. Right."),
      ch('curious', 'Fair question. Are you two close? You seem like a great pair.', "We've been friends forever, actually. Okay, you can stay.", "That's a bit nosy, isn't it?"),
      ch('banter', "I'm the person who's going to be very charming for exactly five minutes.", "Five minutes. Fine. The clock is running.", "Charming is optional. Respect isn't."),
      ch('bold', "I'm {me}, and I'm going to talk to your friend. You can come along if you like.", null, "Excuse me? You don't get to decide that."),
    ],
  },
  chatty: {
    label: 'a chatty friend',
    taste: { warm: 1, curious: 2.5, banter: 2.5, neg: 1, bold: 0.5, flat: -1.5, tryhard: -1.5, rude: -3 },
    line: "Oh my gosh, hi! Are you two friends, or is this a bit?",
    choices: [
      ch('banter', "A bit. I'm in a very dramatic documentary about walking up to strangers.", "HA! I love it. Okay, you can stay. I'm narrating.", "Hm, okay."),
      ch('curious', "Neither yet. How do you two know each other? Tell me everything.", "Okay, so, we met at a terrible party. It's a long story.", "Oh. Um. It's not that interesting."),
      ch('warm', "I'm {me}. You both look like you're having a great day, and I wanted to say hi.", "Aw! That's so nice. Hi!", "Okay. Hi."),
      ch('flat', 'Just saying hi.', "Okay! Hi, I guess?", "Oh. Okay."),
    ],
  },
  flirty: {
    label: 'a flirty friend',
    taste: { warm: 1, curious: 1, banter: 2.5, neg: 2.5, bold: 3, flat: -2, tryhard: -1.5, rude: -3 },
    line: "Ooh, someone's brave. Go on, what's your line?",
    choices: [
      ch('bold', "No line. I just thought you two looked like the most fun people on the street.", "Okay, that's actually smooth. Let them through.", "Hm. Smooth, but not that smooth."),
      ch('banter', "Line? I came here to be completely, embarrassingly sincere. Hope that's okay.", "Ha! Sincere and embarrassing. Okay, we'll allow it.", "Eh. Fair enough."),
      ch('neg', "I had one, but your friend's reaction to it is already more interesting.", "Oh, that is good. Okay.", "Hm. That didn't land."),
      ch('warm', "I'm {me}. I'd love to know what makes you laugh.", "Aw, that's sweet. Hi!", "Okay. Hi."),
    ],
  },
};

export const ROLE_IDS = Object.keys(FRIEND_ROLES);
export const FRIEND_VOICE = { up: ['Okay, I like this one.'], meh: ["Hm. Fine."], down: ["Yeah, no."] };

/** Does this person come with a friend today? About one in four do (seeded, so it's stable through the day). */
export function groupFor(person, day) {
  const r = mulberry32(((person.seed ?? 0) ^ Math.imul(day + 7, 0x9e3779b1)) >>> 0);
  if (r() > 0.25) return null;
  return { role: ROLE_IDS[Math.floor(r() * ROLE_IDS.length)] };
}
