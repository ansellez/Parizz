// Shared conversation pieces: returning-visitor openers, closers (phone number / plan for tomorrow),
// random street events, and text-message beats that work for everyone.
//
// A reply is { tone, text, up, down, meh?, q?, recall?, tag? }:
//   text  - what you say          up   - their reaction if it lands well (W)
//   meh   - reaction if it's OK   down - their reaction if it goes badly (ICK)
//   q     - writer's quality nudge (-1..+1)   recall - what THEY say about it next time you meet
// Placeholders: {name} their name, {me} your name, {fav}, {week}, {place}.
// Anything missing falls back to the person's "voice" lines, so every reaction still answers you naturally.

export const ch = (tone, text, up, down, o = {}) => ({ tone, text, up, down, ...o });

const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];

/** Short bridge before the next topic, so it feels like one flowing conversation. */
export const CONNECTORS = {
  W: ['', '', 'Anyway. ', 'Right. '],
  OK: ['Anyway. ', 'So. ', '', ''],
  ICK: ['Anyway... ', 'Hm. ', 'Right. '],
};

// ---------------------------------------------------------------- returning visitors
export function callbackBeat({ memory, meetup, rng }) {
  const greet = meetup
    ? pick(["You actually came. I wasn't sure you would.", 'There you are, right on time.'], rng)
    : pick(["Oh, hey. It's you again.", "Look who's back.", 'Well, well. {me}.'], rng);
  const recall = memory ? ' ' + memory.line : pick([" I wasn't sure I'd see you again.", ' How have you been?'], rng);
  const all = [
    ch('warm', "It's good to see you again. I was hoping I'd run into you.",
      'Yeah? Good. Me too, honestly.', "Hm. Right. Well, I'm glad you came back."),
    ch('banter', "You say that like you weren't hoping I'd show up.",
      "Hoping? Please. I just happen to be standing exactly where you walk.", "Okay, don't push it."),
    ch('neg', "Don't get excited. I only came back because the rest of the street is boring.",
      "Boring! Wow. Rude. ...But yes, same.", "Okay. Ouch. I thought you'd be nicer today."),
    ch('curious', "How's your week been? Anything interesting happen since I saw you?",
      'Actually, yes. {week}. Honestly it made me think of you.', 'Not much, really. Just the usual.', { q: 0.3 }),
    ch('flat', 'Hey.', 'Hey. That was a very short hey.', 'Hm. Hi.'),
    ch('tryhard', 'Missed me? Of course you did.', 'Ha! Okay, you got me. A bit.', "Wow. Somebody's confident."),
  ];
  const choices = [all[0], pick([all[1], all[2]], rng), all[3], pick([all[4], all[5]], rng)];
  return { line: greet + recall, choices };
}

// ---------------------------------------------------------------- closers
// kind 'number' / 'meetup' only succeed when the vibe is good enough (see grants() in scoring.js).
export function closerBeat({ kind, rng }) {
  if (kind === 'number') {
    const line = pick(['I should get going, but this was actually fun.', "Okay, I really do have to go. I'm glad you stopped, though.", "I've got to head off. This was a nice surprise."], rng);
    const bold = ch('bold', "Then give me your number, and we'll make this a habit.", null,
      'Wow, straight to it. Slow down a little, okay?', {
        kind: 'number',
        yes: "{name} takes your phone, types in a number and hands it back. 'Don't make me regret this.'",
        no: 'Mm, not yet. But find me again tomorrow and ask me then.',
      });
    const warm = ch('warm', 'I really enjoyed this. Could I get your number so we can keep talking?', null,
      "That's kind, but I'm not quite ready for that.", {
        kind: 'number',
        yes: "{name} smiles and types {p} number into your phone. 'I'd like that.'",
        no: "I enjoyed it too. Let's see where tomorrow goes first, okay?",
      });
    const banter = ch('banter', 'Leaving already? Fine. But I need your number so I can check that you got home safe.', null,
      'Hm. That felt a little pushy.', {
        kind: 'number',
        yes: "Ha! Okay. But if you lecture me about road safety, I'm blocking you. Give me your phone.",
        no: 'Nice try. Come find me again, and maybe.',
      });
    const neg = ch('neg', 'Okay, go. But give me your number first. I need proof that someone this opinionated actually exists.', null,
      "Wow. That's not a great way to ask for a number.", {
        kind: 'number',
        yes: "Opinionated? Please. Fine. Here. Take it and prepare to be proven right.",
        no: 'Opinionated? Me? ...Ask me again tomorrow.',
      });
    const flat = ch('flat', 'Okay. See you around.', 'Yeah. See you around.', 'Right. Bye then.');
    const tryhard = ch('tryhard', "Don't worry, I'll make it easy for you: here's my number. You're welcome.", null,
      "Oh no. That's... a lot. Bye!", {
        kind: 'number',
        yes: 'Ha, okay, okay. Give me your phone.',
        no: 'Wow. Confident. But no.',
      });
    return { line, choices: [bold, warm, pick([banter, neg], rng), pick([flat, tryhard], rng)] };
  }

  if (kind === 'meetup') {
    const line = pick(["It's getting late, I should go. Text me later?", 'I have to run. This was fun, as always.'], rng);
    return {
      line,
      choices: [
        ch('bold', "Tomorrow, you and me, {place}. Don't be late.", null, 'Wow, you decided that for me? Hm.',
          { kind: 'meetup', yes: "Tomorrow, {place}. Okay. I'll be there. Don't make me wait.", no: "Slow down. I'll think about it. Text me." }),
        ch('warm', "I'd love to see you again tomorrow. Are you free?", null, "That's sweet, but I'm busy.",
          { kind: 'meetup', yes: "I am, actually. {place}, tomorrow? I'll be there.", no: 'Maybe? Text me tomorrow and we will see.' }),
        pick([
          ch('banter', 'Clear your schedule tomorrow. Yes, even the important appointment with your sofa.', null, 'Hm. I have plans.',
            { kind: 'meetup', yes: 'My sofa will survive. Tomorrow, {place}. Done.', no: "My sofa is very needy. Text me and we'll see." }),
          ch('neg', "Tomorrow, {place}. I'll let you pretend it was your idea.", null, "Pretend? Wow. Okay, I'll think about it.",
            { kind: 'meetup', yes: "My idea. Obviously. Tomorrow, {place}. Don't be late.", no: "Hm. Text me and we'll see." }),
        ], rng),
        ch('flat', 'Okay. Bye.', 'Bye. Text me.', 'Right. Bye.'),
      ],
    };
  }

  // kind 'bye'
  return {
    line: pick(['I should go. See you around?', "Alright, I've got to run. Text me later?"], rng),
    choices: [
      ch('warm', 'Same. Text me when you get a chance.', 'I will. Take care, {me}.', 'Sure. Maybe.'),
      ch('banter', "Go on, then. I'll pretend I'm not sad about it.", "Ha! You're so dramatic. See you soon.", 'Hm. Okay.'),
      ch('neg', "Fine. But I'm texting you, and you'll answer faster than you think.", "We'll see about that. Bye!", 'Wow. Okay, I guess.'),
      ch('flat', 'Okay. See you.', 'See you.', 'Bye.'),
    ],
  };
}

// ---------------------------------------------------------------- random street events
export const EVENTS = [
  {
    line: 'A pigeon swoops in and steals half a croissant from the next table. The owner stares at the empty plate in disbelief.',
    choices: [
      ch('banter', 'Dramatic exit. That pigeon has better timing than most people I know.', 'Ha! Right? A true professional.', 'Hm. Poor guy, though.'),
      ch('warm', "Let me buy them another croissant. That looks like a tragedy.", "That's actually really kind. Okay.", 'Oh. Well, that is nice of you.'),
      ch('neg', 'In fairness, you were staring at it too. I think you were planning the same crime.', "Planning? I'd never. ...Okay, I was thinking about it.", "Excuse me? I'm not a thief."),
      ch('flat', 'Wow. That was fast.', 'Right? Blink and it was gone.', 'Yeah.'),
    ],
  },
  {
    line: 'Out of nowhere the sky opens and everyone scrambles under the nearest awning.',
    choices: [
      ch('bold', "Grab their hand: 'Come on, that awning's free!'", "Okay! Run! ...You're quick, I like that.", 'Whoa. Warn me first next time.'),
      ch('warm', 'Hold your jacket over you both and head for shelter.', "That's really sweet. Thank you.", 'Oh, uh, thanks. You do not have to.'),
      ch('banter', "Well, it's official. Paris hates us both.", 'Ha! At least it hates us equally.', 'Hm. Okay.'),
      ch('rude', 'Complain loudly that the rain has ruined your whole outfit.', null, "It's just rain. Wow."),
    ],
  },
  {
    line: 'Your phone suddenly blasts a ridiculous ringtone in the quiet street. Heads turn.',
    choices: [
      ch('banter', "That's my alarm to remind me to be charming. It's clearly not working.", 'HA! It is working a little.', 'Hm. Okay.'),
      ch('neg', "Sorry, it's your fault for distracting me. I forgot to silence it.", "My fault? Please. ...Okay, maybe.", "Don't blame me. That's your phone."),
      ch('flat', 'Silently mute it and carry on.', 'Smooth enough.', 'Right.'),
      ch('rude', "Pretend it isn't yours and glare at the person next to you.", null, "That was obviously yours. Wow."),
    ],
  },
  {
    line: 'A street accordionist strikes up a song right beside you, very loudly and very dramatically.',
    choices: [
      ch('bold', "Hold out a hand: 'May I have this dance?'", 'Wait, really? ...Okay. One dance.', "In the middle of the street? Hm. I'm not sure."),
      ch('banter', "Perfect. Now it feels like a terrible romantic movie, and I'm the lead.", "Lead? Dream on. Co-star, maybe.", 'Hm. Okay.'),
      ch('neg', "Do you think he knows any song that isn't about heartbreak? That's not great for my confidence.", 'Your confidence is fine. Look at you.', 'Hm. Not great for the mood, either.'),
      ch('flat', 'Wow. That is loud.', 'Right? Very loud.', 'Yeah.'),
    ],
  },
];

// ---------------------------------------------------------------- texting (works for everyone)
export const TEXT_COMMON = [
  {
    id: 'c-t1',
    line: "Hey {me}! Random question: what's the best thing you ate this week?",
    choices: [
      ch('banter', "I don't want to brag, but I made toast. It was only slightly burnt.", 'Slightly burnt toast: the breakfast of champions. I respect it.', "Hm. That's a lot of detail about toast."),
      ch('curious', 'A warm croissant from this morning. What about you?', "Warm?! Okay, you win. Mine was a very average sandwich, but it was filling.", 'Nice. Mine was a sandwich.', { q: 0.3 }),
      ch('neg', "Why, are you planning to judge it? I have a feeling you are.", "Obviously. I judge everything. It's my best quality.", 'Wow. It was a genuine question.'),
      ch('flat', 'Not much. You?', 'Ha. Not much either.', 'Okay.'),
    ],
  },
  {
    id: 'c-t2',
    line: "I've got five minutes. Tell me something that made you smile today.",
    choices: [
      ch('warm', 'Honestly? Getting your message.', "...Okay, that's really sweet. Now I'm smiling.", 'Aw. That is nice, I guess.'),
      ch('banter', 'A dog in a tiny raincoat. Paris is undefeated.', 'A TINY RAINCOAT. Okay, you win today.', 'Hm. Cute, I suppose.'),
      ch('neg', 'Besides watching you try to be interesting over text? Not much.', 'Rude. And accurate. ...Moving on.', 'Wow. That was a bit harsh.'),
      ch('flat', 'Nothing really.', 'Oh. Well, I hope tomorrow is better.', 'Okay.'),
    ],
  },
  {
    id: 'c-t3',
    line: 'What are you up to later? Please say something more exciting than my plans.',
    choices: [
      ch('banter', "I'm planning to stare dramatically at a ceiling. It's very artistic.", 'Ha! I can picture that. I might join you.', 'Hm. I was hoping for more.'),
      ch('neg', "Exciting? You're asking the wrong person. But I could pretend, if that helps.", "Pretending is the best part. Go on.", "Oh. That's... not very exciting."),
      ch('warm', "Nothing yet. I'd rather spend it talking to you.", 'That is a good plan. I like it.', "Aw. That's sweet, but I'm busy later."),
      ch('curious', 'Nothing yet. What are your plans? Maybe I can steal them.', 'Steal away. I need help making them more fun.', 'Mine are boring, sorry.', { q: 0.3 }),
    ],
  },
];

/** Offered by text once rapport is decent: a chance to plan a real meetup. */
export const INVITE_TEXT = {
  id: 'c-invite',
  line: 'By the way, what are you up to tomorrow? I could use some good company.',
  choices: [
    ch('bold', "Seeing you, {place}, whenever you like. I'm not taking no for an answer.", null, 'Hm. Bold. A bit too bold.',
      { kind: 'meetup', yes: "Okay, that's a plan. {place}, tomorrow. I'll be there.", no: "I'll see how my day goes. Text me and we'll see." }),
    ch('warm', "Honestly? Hoping you'd be free. Could we meet {place}?", null, "That's sweet, but I can't tomorrow.",
      { kind: 'meetup', yes: "I'd like that. {place} tomorrow, then.", no: 'Maybe? Ask me tomorrow morning.' }),
    ch('banter', 'Making you laugh at {place}. It is my only skill, and I am committed.', null, 'Hm. Maybe another time.',
      { kind: 'meetup', yes: "Committed, huh? Okay. {place}, tomorrow. Make me laugh.", no: 'Ha. Ask me again soon.' }),
    ch('flat', 'Not much. Why?', 'Oh. Just wondering. Never mind.', 'Never mind then.'),
  ],
};
