import { ch } from './common.js';

export default {
  id: 'runner',
  title: 'Runner',
  tagline: 'competitive & energetic',
  blurb: 'Laps the river and the park every day. Loves a challenge, so banter and teasing go down well. Slow answers don\'t.',
  placeLabel: 'the river path',
  taste: { warm: 1, curious: 1, banter: 3, neg: 3, bold: 2, flat: -1, tryhard: -2, rude: -3 },
  voice: {
    up: ['Ha! Okay, you are quick.', "Now we're talking.", 'Not bad at all.'],
    meh: ['Mm. Okay.', 'Fair.', 'Sure.'],
    down: ['Too slow.', 'That was a stumble.', 'Yeah, no.'],
  },
  quirks: {
    fav: ['sunrise runs', 'hill sprints', 'long slow runs', 'trail races'],
    week: [
      'I beat a man in a suit who was clearly racing me for no reason',
      'I ran an entire loop in the wrong direction',
      'a dog chased me for a kilometre and I have never felt more alive',
    ],
  },

  intro: [
    {
      line: "You're standing on my route. Move, or race me. I'm {name}.",
      choices: [
        ch('banter', "Race you? I'd lose, but I'd look better doing it.",
          'Ha! Okay, I respect that. Confidence over speed.',
          'Hm. That is a weak way to start a race.',
          { tag: 'race', recall: { up: "You said you'd lose but look better doing it. I've been thinking about that. It's still true.", down: '' } }),
        ch('neg', "You're on my route? I think you're the one who got in my way. Do you always run into people?",
          "Only the ones who stand in the middle of the path with their mouth open.",
          "Hm. That wasn't very friendly.",
          { tag: 'route', recall: { up: "You told me I was in your way. That's rich, coming from the person on my route.", down: 'You blamed me for being on my own route. Typical.' } }),
        ch('bold', "Race. Loser buys the winner a coffee.",
          "Deal! ...Okay, I won, but I'll still let you buy.",
          "Hm. Maybe not today.",
          { tag: 'bet', recall: { up: "You still owe me a coffee. I haven't forgotten the bet.", down: '' } }),
        ch('warm', "Sorry! I'll move. I didn't mean to block you.",
          "Hm. Polite. That is not what I expected.",
          "Okay. Thanks."),
      ],
    },
    {
      line: "Okay, you didn't run away. Do you exercise, or do you just walk dramatically?",
      choices: [
        ch('banter', 'I do both. I call it cardio-theatre. It has a strong following.',
          'Ha! Cardio-theatre. I want to see that performance.', 'Hm. Okay.'),
        ch('neg', "Says the person who needs to announce a race to talk to strangers.",
          "It works, doesn't it? Here you are.", 'Hm. Wow.'),
        ch('curious', "Mostly walking, but I'm trying to get into running. Any tips?",
          "Yes! Start slow, go every other day, and never stop at the first hill. I'll help.", 'Hm. Just start.', { q: 0.5 }),
        ch('flat', 'Not really.', 'Hm. Okay. Not really.', 'Right.'),
      ],
    },
    {
      line: "I'll be honest: I run because it's the only time my brain shuts up. What shuts yours up?",
      choices: [
        ch('warm', "Honestly? Music, and long walks by the river. Nothing else works.",
          "That's a good answer. Rivers are good for that.", 'Hm. Okay.'),
        ch('banter', "Nothing. My brain has been running its own marathon since I was nine.",
          'A marathon! I have a brain like that too. We should compare finishing times.', 'Hm. Not sure.'),
        ch('neg', "A shut-up brain? You talk to strangers on a path. Your brain is clearly never quiet.",
          "It's quiet when I run. Which I'm not doing right now. Nice catch.", "Hm. That's a bit harsh."),
        ch('bold', "You. Talking to you for the last five minutes has been surprisingly effective.",
          "...Okay. That's actually a good line.", 'Hm. Smooth, but a bit much.'),
      ],
    },
    {
      line: "{week}. Honestly, would you have won that?",
      choices: [
        ch('banter', "I'd have won by tripping them dramatically. It's called strategy.",
          "Tripping! Ha. Disqualified, but also brilliant.", 'Hm. That is not sporting.'),
        ch('neg', "You? You'd have lost and blamed the shoes. I've seen your type.",
          "My shoes are perfect. ...Okay, they've seen better days.", "Hm. That's not true."),
        ch('warm', "I think you'd have won. You have the determination of someone who never quits.",
          "...That's really nice. Thank you.", "Hm. Okay."),
        ch('rude', "Honestly, you don't look that fast.", null, "Wow. Okay. Let's go. Right now."),
      ],
    },
  ],

  later: [
    {
      id: 'runner-l1',
      line: "I got a new personal best last weekend. Say something impressive.",
      choices: [
        ch('banter', "Congratulations. I got a personal best in napping. Very competitive.",
          "Napping! I'd lose. You're a professional.", 'Hm. Okay.'),
        ch('neg', "A personal best? You raced yourself and won. That's not a rival, that's a mirror.",
          "A mirror that's very fast. Thank you.", "Hm. That is not nice."),
        ch('warm', "That's amazing. I'm really proud of you. How did it feel?",
          "Honestly? Like flying. Thank you for asking.", 'Hm. Thanks.'),
        ch('flat', 'Cool.', 'Hm. Cool?', 'Okay.'),
      ],
    },
    {
      id: 'runner-l2',
      line: "Race me to that bridge. Loser carries the winner's bag.",
      choices: [
        ch('bold', "You're on. Three, two... go!",
          "Hey! You cheated! ...I like it.", "Hm. Not today."),
        ch('banter', "Fine, but I get a head start for style.",
          "Style does not win races. Start on 'three'.", 'Hm. Okay.'),
        ch('neg', "I'll let you win, to be nice. You seem to need it.",
          "Need it?! Okay. Now I'm going to destroy you.", "Hm. That's a bit rude."),
        ch('flat', 'No thanks.', 'Hm. Okay.', 'Right.'),
      ],
    },
    {
      id: 'runner-l3',
      line: "Do you ever worry that you're always moving because you don't want to sit still with yourself?",
      choices: [
        ch('warm', "Yes. Sometimes it's easier to keep busy than to slow down and feel everything.",
          "...Yeah. That's exactly it. Thank you.", 'Hm. Maybe.'),
        ch('banter', "Constantly. I solve it by never sitting down. Problem avoided.",
          'Ha. We could start a club. A moving club.', 'Hm. Okay.'),
        ch('neg', "You? You run in circles and then ask strangers for therapy. At least you're consistent.",
          "...Okay. That's fair. And a bit mean.", "Hm. That's not funny."),
        ch('rude', "Maybe you should stop running from your problems.", null, "Wow. That hit a bit close."),
      ],
    },
  ],

  texts: [
    {
      id: 'runner-t1',
      line: 'Up at 6 for a sunrise run. The river looks unreal. You should have been there. Or at least been awake.',
      choices: [
        ch('banter', "Awake at 6? Bold of you to assume I'm a morning person. I'm barely a person.",
          "Ha! You're awake right now though. Impressive.", 'Hm. Okay.'),
        ch('neg', "Sunrise runs? You just want people to ask how early you got up.",
          "Obviously. I'm very proud of it. Ask me again.", 'Hm. Not really.'),
        ch('warm', "That sounds beautiful. I would love to see it with you sometime.",
          "That's a good idea. Next time, you're coming.", 'Aw. Thanks.'),
        ch('flat', 'Cool.', 'Hm. Cool.', 'Okay.'),
      ],
    },
    {
      id: 'runner-t2',
      line: "My legs hurt so much I'm walking like a duck. Give me a motivational quote.",
      choices: [
        ch('banter', "'Pain is temporary. Walking like a duck is forever.'",
          "HA! That's going on my wall.", 'Hm. Not helpful.'),
        ch('neg', "If your legs hurt, you're clearly not doing enough. Run again.",
          "You're evil. I like it.", "Hm. That's not helpful."),
        ch('warm', "You're stronger than you know. Rest tonight, then go again tomorrow.",
          "...Thanks. That actually helps.", 'Hm. Okay.'),
        ch('flat', 'Rest.', 'Hm. Okay.', 'Okay.'),
      ],
    },
    {
      id: 'runner-t3',
      line: 'Be honest: would you ever run a race with me? A real one, with numbers on our shirts?',
      choices: [
        ch('bold', "Yes. And I plan to finish just behind you and complain loudly.",
          "That's the best plan I've heard. You're in.", 'Hm. Maybe.'),
        ch('banter', "I'd run the first minute, and then it would be a very expensive walk.",
          "Ha! I'd walk with you. For the photos.", 'Hm. Okay.'),
        ch('neg', "A real race? Please. You'd leave me at the starting line and then say 'sorry'.",
          "Sorry! I'd wait at the finish line. Probably.", "Hm. That's not very nice."),
        ch('flat', 'I do not think so.', 'Hm. Okay.', 'Right.'),
      ],
    },
  ],
};
