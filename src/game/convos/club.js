// Club conversations: loud, short, flirty. Two quick beats, then the usual closer. Their words are partly drowned
// out by the music (see maskNoise), so their body language does most of the talking.
import { ch } from './common.js';

export const CLUB_BEATS = [
  {
    line: "(over the music) Hey! Did you come here alone? What are you drinking?",
    choices: [
      ch('banter', 'Alone? I came with a very dramatic playlist in my head.'),
      ch('warm', 'I came to meet people. What about you?'),
      ch('curious', "Just me. What's the best thing about this place?"),
      ch('neg', "You ask a stranger what they're drinking. Bold. I'll answer if you go first."),
      ch('bold', "Whatever you're having. And a dance, if you're up for it."),
      ch('flat', 'Water.'),
    ],
  },
  {
    line: "(shouting) Okay, honest answer: are you a good dancer, or just confident?",
    choices: [
      ch('banter', 'Confident. Reality is optional.'),
      ch('bold', "Let's find out."),
      ch('warm', "Honestly? Terrible. But I'm having a great time."),
      ch('neg', "Says the person who's been watching me for five minutes."),
      ch('curious', 'Both? What is your secret?'),
      ch('flat', 'No.'),
    ],
  },
  {
    line: "(leaning closer) Everyone here is trying so hard. What's your move?",
    choices: [
      ch('warm', "No move. I'd just like to talk to someone real tonight."),
      ch('banter', "I don't have a move. I have a spreadsheet and a lot of hope."),
      ch('bold', 'You. I have a move. It starts with you getting a drink with me.'),
      ch('neg', "My move is to act like I'm not trying. How's it working?"),
      ch('tryhard', "I don't need a move. Just look at me."),
      ch('curious', "What's yours? It looks like you're better at this than anyone."),
    ],
  },
];

/** Between sets, the club's stage performers talk about the work. They are people with a craft, not part of the show. */
export const PERFORMER_BEATS = [
  {
    id: 'perf-routine',
    line: "(catching my breath between sets) Oh, you're not just watching. Most people only watch. What did you think of the routine?",
    choices: [
      ch('curious', 'How long did it take to learn? The coordination looked brutal.', null, null, { q: 0.5 }),
      ch('warm', 'It was beautiful. You can tell how much you love doing it.'),
      ch('banter', "I'm here to be humbled by someone who can do that and still smile."),
      ch('bold', 'I think the best act in the building just walked off stage. Can I buy you a drink?'),
      ch('tryhard', "I couldn't take my eyes off you."),
      ch('flat', 'It was fine.'),
    ],
  },
  {
    id: 'perf-unseen',
    line: "Everyone thinks it's all glitter. Honestly, it's rehearsals, sore feet and early mornings. What do you work hard at that nobody sees?",
    choices: [
      ch('warm', "Honestly? Learning to talk to people without overthinking it. It's a skill, and I'm practising.", null, null, { q: 0.4 }),
      ch('curious', 'What keeps you going on the days it all feels like too much?'),
      ch('banter', 'Parallel parking. Nobody sees it because everyone looks away.'),
      ch('neg', "So the effortless stage presence is a trick? I'm shocked. Shocked and impressed."),
      ch('flat', 'Not much.'),
    ],
  },
];

/** In the quiet VIP room you can finally hear each other, so the questions get more personal. */
export const VIP_BEATS = [
  {
    id: 'vip-quiet',
    line: "Okay, that's better. I can actually hear you now. So what is a normal night for you, when you're not in a place like this?",
    choices: [
      ch('curious', 'Honestly? Tea, a show, and an early night. What about you?'),
      ch('banter', 'Normal night: argue with a recipe, lose, order food.'),
      ch('warm', "Quiet, mostly. I like nights like this because they're rare."),
      ch('bold', "Tonight is better than normal. It's got you in it."),
      ch('flat', 'Nothing special.'),
    ],
  },
  {
    id: 'vip-real',
    line: "Can I tell you something? I came out tonight because I felt a bit stuck lately. What's something you're trying to get better at?",
    choices: [
      ch('warm', "Talking to people without overthinking it. It's a skill, and I'm practising.", null, null, { q: 0.4 }),
      ch('curious', "Stuck how? I'd like to hear it, if you're happy to share."),
      ch('banter', 'Parallel parking. Emotionally and literally.'),
      ch('neg', "You came to a nightclub to fix being stuck? Bold strategy. It's working so far."),
      ch('tryhard', "I'm already perfect, so nothing."),
    ],
  },
];

/** Replace some words with "…" to mimic the music drowning out what's said. Names and numbers stay legible. */
export function maskNoise(text, rng = Math.random, amount = 0.25) {
  return text
    .split(' ')
    .map((w) => (w.length > 3 && !/[0-9]/.test(w) && !/^[A-Z]/.test(w) && rng() < amount ? '…' : w))
    .join(' ')
    .replace(/(… ?){2,}/g, '… ');
}
