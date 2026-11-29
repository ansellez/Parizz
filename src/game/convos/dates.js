// Date content: activities (and who likes what), the three date beats, and generic reactions by tone.
// A date is: arrival -> a real conversation -> goodnight. Picking the right activity for the person pays off.
import { ch } from './common.js';

export const ACTIVITIES = {
  cafe: { icon: '☕', name: 'Café terrace', line: "I love this spot. They make the best croissants on the street." },
  seine: { icon: '🌉', name: 'Walk along the Seine', line: 'The river looks gorgeous tonight. Good choice.' },
  park: { icon: '🎠', name: 'Park and carousel', line: "I haven't been on a carousel since I was a kid. Don't judge me." },
  dinner: { icon: '🍷', name: 'Candlelit dinner', line: 'Okay, this is fancier than I expected. I like it.' },
  gallery: { icon: '🖼️', name: 'Art gallery', line: "It's so quiet in here. I could stay for hours." },
  books: { icon: '📚', name: 'Riverside bookstalls', line: 'I could get lost in these stalls. Be careful, I might not leave.' },
};

// Each personality likes two activities, dislikes one, and is neutral on the rest.
export const FITS = {
  barista: { like: ['cafe', 'dinner'], dislike: ['gallery'] },
  artist: { like: ['gallery', 'park'], dislike: ['dinner'] },
  busker: { like: ['seine', 'park'], dislike: ['books'] },
  bookseller: { like: ['books', 'gallery'], dislike: ['park'] },
  runner: { like: ['seine', 'park'], dislike: ['dinner'] },
  baker: { like: ['cafe', 'park'], dislike: ['gallery'] },
};
export const fitOf = (archId, activityId) => (FITS[archId].like.includes(activityId) ? 1 : FITS[archId].dislike.includes(activityId) ? -1 : 0);

const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];

/** The three beats of a date. `{fav}` is something she's told you about; asking about it earns a bonus. */
export function dateBeats({ activity, rng }) {
  const arrival = {
    line: pick(["You made it! I was hoping you would.", 'There you are. Right on time.'], rng) + ' ' + activity.line,
    choices: [
      ch('warm', "I wouldn't have missed it. You look great."),
      ch('banter', "I made it too. I was starting to think I'd have to flirt with a pigeon instead."),
      ch('neg', "Okay, you clearly spent time on that outfit. Don't think I didn't notice."),
      pick([ch('flat', 'Hey.'), ch('tryhard', 'Of course I came. Who could resist this?')], rng),
    ],
  };
  const middle = {
    line: "Okay, tell me something about you that I wouldn't guess.",
    choices: [
      ch('warm', "Honestly? I'm a lot more nervous than I look right now."),
      ch('banter', 'I once spent a whole weekend arguing with a GPS. It won.'),
      pick([ch('neg', "You first. You've been mysterious all night, and it's starting to feel like a strategy."), ch('bold', "That I'm very sure I want to see you again.")], rng),
      ch('curious', "Actually, I'd rather hear more about you. You told me about {fav}. What's the story there?", null, null, { q: 0.5, remember: true }),
    ],
  };
  const goodnight = {
    line: "This has been really nice. I don't want it to end yet.",
    choices: [
      ch('warm', 'Me neither. Walk with me for a bit?'),
      ch('bold', "Then it doesn't have to end. Come on, I know a spot."),
      ch('banter', "Careful, you're making it hard to leave with any dignity."),
      ch('flat', 'Yeah. Good night, I guess.'),
    ],
  };
  return [arrival, middle, goodnight];
}

/** Reactions by tone and outcome (W = lands well, OK = fine, ICK = falls flat). */
export const DATE_REPLY = {
  warm: { W: ["That's really sweet. Thank you.", "Okay... you're making this hard to resist."], OK: ['Aw. Thanks.', "That's kind."], ICK: ['Hm. That felt like a bit much, honestly.', "Okay... let's slow down."] },
  curious: { W: ['Ooh, good question. I like that you asked.', "Nobody ever asks me that. I'm into it."], OK: ['Oh. Well. It is a long story.', 'Sure. Maybe another time.'], ICK: ["I'd rather not get into that.", 'Hm. Can we talk about something else?'] },
  banter: { W: ["Ha! You're ridiculous. I love it.", 'Okay, that actually made me laugh out loud.'], OK: ['Heh. Okay.', 'Fair enough.'], ICK: ['Hm. Not really the moment for jokes.', 'Okay, that fell a bit flat.'] },
  neg: { W: ["Excuse me? ...Okay, fair. I deserved that.", 'Ha! Rude. Also accurate.'], OK: ['Wow. Okay.', 'Funny. Slightly.'], ICK: ["That wasn't very nice.", 'Ouch. That one stung a bit.'] },
  bold: { W: ['Okay. I like someone who knows what they want.', 'Confident. I like it.'], OK: ["Bold. Let's see.", 'Hm. Maybe.'], ICK: ['That was a bit much.', 'Slow down a little.'] },
  flat: { W: ['Ha. Low effort, but fine.'], OK: ['Mm. Okay.', 'Right.'], ICK: ['Wow. Okay.', 'Is that all?'] },
  tryhard: { W: ['Okay, that was so cheesy it worked.'], OK: ['Ha. That was a line.'], ICK: ['Please never say that again.', 'Oh no.'] },
  rude: { W: ['...'], OK: ['...'], ICK: ["Wow. I'm not going to pretend that was okay."] },
};

/** When you bring up something they told you before and it lands. */
export const DATE_REMEMBERED = ["Ha, you remembered! That's really sweet.", "You actually remembered that. I'm impressed."];

/** Asking to be official: one beat. Only offered when both meters are high enough. */
export function askBeat() {
  return {
    line: 'So... what are we, exactly?',
    choices: [
      ch('warm', "I'd like us to be official. I really like you."),
      ch('bold', "We're together. I'm just letting you know."),
      ch('banter', "We're two people who keep running into each other on purpose. I'd like to make that official."),
      ch('flat', "I don't know. What do you think?"),
    ],
  };
}
export const ASK_REPLY = {
  yes: ["Okay. Yes. Let's do it.", "I was hoping you'd say that. Yes.", 'Yes. Absolutely yes.'],
  no: ["I really like you, but I'm not ready for that yet.", 'Not yet. Give me a little more time.'],
};

/** She found out about the others. */
export const DRAMA = {
  line: "Hey. Someone told me you've been seeing other people. Is that true?",
  choices: [
    { key: 'honest', tone: 'warm', text: "It's true, and I'm sorry. I should have been upfront about it." },
    { key: 'deny', tone: 'flat', text: "No. That's not true. Whoever said that is wrong." },
    { key: 'ownit', tone: 'bold', text: "Yes. And I'm not going to pretend otherwise. I want to see where this goes with you." },
    { key: 'letgo', tone: 'flat', text: "Yes. Maybe it's best if we leave it here." },
  ],
  stay: ["Okay. Thank you for being honest. We'll see.", "I'm not happy about it, but I'll give you one chance.", "Hm. Okay. I'll let it go. Once."],
  leave: ["Then I think we're done here. Goodbye.", "I thought you were different. Goodbye.", "I can't do this. Take care of yourself."],
};
