// Personal topics: every person brings up their own interests, and reacts in their own voice.
// So two people never have quite the same conversation, even with the same choices on screen.
import { ch } from './common.js';

export const INTERESTS = {
  music: {
    noun: 'music', things: ['an old jazz record', 'the same synthwave playlist', 'a song I cannot stop humming', 'a vinyl I found at a flea market', 'a bassline I cannot shake'],
    line: "I've had {thing} on repeat all week. Do you have a song that gets you every single time?",
    banter: "On repeat all week? Your neighbours deserve a medal.",
  },
  travel: {
    noun: 'travel', things: ['Lisbon in the spring', 'a train across Japan', 'the Greek islands', 'a road trip down the coast', 'a cabin somewhere very quiet'],
    line: "I'm saving for a trip. {thing} is the dream. Where would you go, if you could?",
    banter: "Wherever you go, I hope they have great coffee and terrible signal.",
  },
  food: {
    noun: 'food', things: ['bowl of ramen', 'plate of pasta', 'chocolate tart', 'slice of lemon cake', "dumpling I'm still thinking about"],
    line: "I think I just had the best {thing} of my life. Are you a foodie, or more of a survivor?",
    banter: "A foodie? I once cried over a perfect croissant. I'm basically a professional.",
  },
  fitness: {
    noun: 'fitness', things: ['ran my first 10k', 'hit a new deadlift record', 'survived a spin class', 'tried climbing for the first time', 'swam a whole mile'],
    line: "I finally {thing}. Sore, but proud. Do you work out, or just admire people who do?",
    banter: "Sore and proud? That's the entire sport, honestly.",
  },
  books: {
    noun: 'books', things: ['a crime novel', 'a book of short stories', 'some very dramatic poetry', "a fantasy series I can't put down", 'an old travel diary'],
    line: "I stayed up way too late reading {thing}. What was the last thing that kept you up?",
    banter: "I stay up late for chaos. Books are just chaos with better manners.",
  },
  film: {
    noun: 'film', things: ['an old romance', 'a Studio Ghibli film', 'a very sad indie film', 'a documentary about bees', 'a black-and-white classic'],
    line: "I rewatched {thing} last night and cried at the exact same part again. Does a film do that to you?",
    banter: "You cry at the same part every time? That's called commitment.",
  },
  art: {
    noun: 'art', things: ['a small gallery', 'a street-art tour', 'a photography show', 'a pottery class', 'an exhibition of old posters'],
    line: "I went to {thing} and stood in front of one picture for twenty minutes. Do you ever do that?",
    banter: "Twenty minutes with one picture? That's a longer relationship than my last one.",
  },
  dogs: {
    noun: 'dogs', things: ['a very dramatic poodle', "my neighbour's enormous puppy", 'a three-legged rescue', 'a golden retriever puppy', 'a very grumpy bulldog'],
    line: "I spent my weekend dog-sitting {thing}. Best company ever. Dog person or cat person?",
    banter: "Dog person, obviously. Cats are just roommates who judge you.",
  },
  tech: {
    noun: 'tech', things: ['building a tiny app', 'a new mechanical keyboard', 'taking apart an old radio', 'fixing a broken phone', "a robot I'm building"],
    line: "I've been obsessed with {thing} all week. I know it's nerdy. Are you into gadgets, or do you avoid them?",
    banter: "My phone is basically a very expensive alarm clock, so I'm the wrong person to ask.",
  },
  fashion: {
    noun: 'fashion', things: ['a vintage leather jacket', 'a perfect pair of boots', 'a ridiculous hat', 'a tailored coat', 'a pair of vintage sunglasses'],
    line: "I found {thing} at a flea market and I'm unreasonably proud. Do you care what you wear, or do you throw things on?",
    banter: "A ridiculous hat? Say no more. Bold look, and I respect it.",
  },
  nature: {
    noun: 'the outdoors', things: ['by the river', 'in the park watching birds', 'walking along the canal', 'on a long cycle ride', 'watching the sunrise'],
    line: "I spent the morning {thing}. It's the only time my head goes quiet. Where's your quiet place?",
    banter: "Mine is the bathroom, with the door locked. But the river sounds nicer.",
  },
  games: {
    noun: 'games', things: ['a cosy farming game', 'a board game night', 'an impossible puzzle game', 'a chess match against my cousin', 'a tiny pixel-art adventure'],
    line: "I lost a whole evening to {thing}. No regrets. Are you a gamer, or do you have a real hobby?",
    banter: "A real hobby? My hobby is pretending I have time for a hobby.",
  },

  perfume: {
    noun: 'perfume', things: ['a fig and cedar perfume', 'a vanilla and smoke scent', 'a bottle that smells like rain on stone', 'a bergamot cologne', 'a rose and pepper fragrance'],
    line: "I finally bought {thing}, and I keep smelling my own wrist like a lunatic. Do you wear a signature scent?",
    banter: "Smelling your own wrist isn't lunacy. It's quality control.",
  },
  animals: {
    noun: 'animals', things: ['a hedgehog that visits my garden', 'a very judgemental cat', 'a baby goat video I watched forty times', 'an owl I spotted last night', 'a pigeon that follows me to work'],
    line: "I can't stop thinking about {thing}. Are you an animal person, or do you keep your distance?",
    banter: "A judgemental cat is just a tiny landlord. I respect that.",
  },
  coffee: {
    noun: 'coffee', things: ['a cardamom latte', 'a flat white from a tiny roaster', 'a cold brew that nearly killed me', 'a perfect cortado', 'a pour-over that took ten minutes'],
    line: "I had {thing} this morning and it changed my whole mood. Are you a coffee person or a tea person?",
    banter: "Coffee people are just tea people who gave up on subtlety.",
  },
  plants: {
    noun: 'plants', things: ['a fiddle-leaf fig that finally grew a leaf', 'a tiny cactus I rescued', 'a basil plant that is thriving', 'a windowsill full of herbs', 'a monstera taking over my flat'],
    line: "I'm very proud of {thing}. Do you have green fingers, or is everything you touch doomed?",
    banter: "Everything I touch is doomed. I'm the reason plants write wills.",
  },
  astrology: {
    noun: 'astrology', things: ['a Mercury retrograde excuse', 'my moon sign reading', 'a birth chart a friend made me', 'a horoscope that was creepily accurate', 'a tarot card I keep drawing'],
    line: "I got {thing} and now I can't stop overthinking it. Do you believe in any of that, or is it nonsense?",
    banter: "I believe in horoscopes exactly when they say something nice.",
  },
  sports: {
    noun: 'sports', things: ['a pick-up basketball game', 'a five-a-side football match', 'a tennis lesson that humbled me', 'a late-night match on TV', 'a pick-up volleyball session by the river'],
    line: "I played {thing} and my legs are furious. Do you play anything, or are you strictly a spectator?",
    banter: "Strictly a spectator. Elite level. Gold medal in sitting.",
  },
  cooking: {
    noun: 'cooking', things: ['a risotto that finally worked', 'a lemon tart from scratch', 'a spicy noodle experiment', 'a sourdough loaf that actually rose', "a curry from my grandmother's recipe"],
    line: "I cooked {thing} last night and nobody was there to witness it. Do you cook, or do you just order in?",
    banter: "I cook with confidence and apologise to the smoke alarm.",
  },
  photography: {
    noun: 'photography', things: ['a roll of film I just developed', 'a street photo of a stranger laughing', 'a sunset from a rooftop', 'a blurry shot that turned out beautiful', 'an old camera from a flea market'],
    line: "I got {thing} and I keep looking at it. Do you take photos, or do you just live in the moment?",
    banter: "I mostly photograph my lunch. Art is subjective.",
  },
  dancing: {
    noun: 'dancing', things: ['a salsa class', 'a spontaneous kitchen dance', 'a swing night that wrecked my feet', 'a silly dance challenge', 'a slow dance at a wedding'],
    line: "I went to {thing} and I have never felt so uncoordinated or so alive. Do you dance, or do you guard the wall?",
    banter: "I guard the wall professionally. Great view.",
  },
  languages: {
    noun: 'languages', things: ['a French phrase I finally nailed', 'a Japanese lesson', 'an Italian song I am learning', 'a Spanish podcast', 'a Portuguese joke I only half understood'],
    line: "I'm learning a language, and today I got {thing}. Do you speak anything besides English, or is it just me being brave?",
    banter: "I speak fluent confident nodding.",
  },
  comedy: {
    noun: 'comedy', things: ['a stand-up show in a basement', 'a ridiculously good improv night', 'a comedian who roasted me', 'a sketch I replayed ten times', 'a joke that took me an hour to get'],
    line: "I saw {thing} and my stomach hurt from laughing. What is the funniest thing you've seen lately?",
    banter: "The funniest thing I've seen lately is my bank account.",
  },
  history: {
    noun: 'history', things: ['a tiny museum nobody visits', 'an old map of Paris', 'a walking tour of the catacombs', 'a story about a forgotten bridge', 'a medieval cellar under a bar'],
    line: "I stumbled into {thing} and lost two hours. Do you like old stories, or are you more of a future person?",
    banter: "I'm a past person. My favourite era is yesterday's lunch.",
  },
};

const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];

/** Their line about something they love, and four ways to respond. Reactions come from their voice (VOICE_REPLY). */
export function topicBeat(interestId, rng = Math.random, person = null) {
  const it = INTERESTS[interestId];
  // a person's detail is theirs: stable, so they remember it when you meet again
  const thing = person ? it.things[((person.seed ?? 0) + interestId.length * 31 + interestId.charCodeAt(0)) % it.things.length] : pick(it.things, rng);
  const sub = (s) => s.replaceAll('{thing}', thing).replaceAll('{noun}', it.noun);
  const v = { voiceReply: true };
  const warm = ch('warm', 'That sounds like it really matters to you. I like that.', null, null, v);
  const neg = ch('neg', sub("Of course you have strong feelings about {noun}. You've probably got a ranking and everything."), null, null, v);
  const bold = ch('bold', 'I want to hear more. Over a drink, somewhere better than this street.', null, null, v);
  const flat = ch('flat', 'Cool.', null, null, v);
  const tryhard = ch('tryhard', "Cool? You know what's cooler? Me, hanging out with you.", null, null, v);
  return {
    id: 'topic-' + interestId,
    topic: interestId,
    line: sub(it.line),
    choices: [
      ch('curious', sub('Wait, {thing}? What got you into that?'), null, null, { ...v, q: 0.4 }),
      ch('banter', sub(it.banter), null, null, v),
      pick([warm, neg, bold], rng),
      pick([flat, tryhard], rng),
    ],
  };
}

// How each voice reacts, by tone and how it landed (W = great, OK = fine, ICK = badly).
export const VOICE_REPLY = {
  dry: {
    warm: { W: '...That is annoyingly sweet. Fine. I like you.', OK: 'Hm. Thanks, I guess.', ICK: 'Okay, that was a bit much for a Tuesday.' },
    curious: { W: "Finally, a question worth answering. I'm almost impressed.", OK: "It's a long story. Short version: it's good.", ICK: "I'd rather not turn this into an interview." },
    banter: { W: "Ha. Okay, that was actually funny. Don't let it go to your head.", OK: 'Mm. Cute.', ICK: 'Hm. Try again.' },
    neg: { W: 'Rude. Correct, but rude. I respect it.', OK: 'Wow. Bold of you.', ICK: 'That was uncalled for, honestly.' },
    bold: { W: 'Direct. I can work with direct.', OK: 'Hm. Maybe.', ICK: 'Slow down.' },
    flat: { W: '...Cool. Very expressive.', OK: 'Mm. Okay.', ICK: 'Wow. Riveting.' },
    tryhard: { W: 'That was awful. And weirdly charming.', OK: 'Please stop.', ICK: "I'm leaving if you do that again." },
    rude: { W: '...', OK: '...', ICK: 'Wow. No.' },
  },
  bubbly: {
    warm: { W: "Aww, that's so sweet! You're adorable!", OK: 'Aw, thanks!', ICK: 'Oh... okay. That got a bit heavy!' },
    curious: { W: 'Ooh, nobody ever asks me that! I love that you did!', OK: 'Oh, um, it is a long story!', ICK: 'Haha, wow, so many questions!' },
    banter: { W: "HA! You're hilarious!", OK: 'Haha, okay!', ICK: "Hm, I didn't quite get that one." },
    neg: { W: 'Oh my gosh, rude! ...I love it.', OK: 'Haha, okay, ouch!', ICK: "Aw, that wasn't very nice." },
    bold: { W: 'Ooh, confident! I like it!', OK: 'Haha, maybe!', ICK: 'Whoa, slow down!' },
    flat: { W: 'Haha, okay, cool!', OK: 'Um, okay!', ICK: '...Oh. Okay.' },
    tryhard: { W: 'Hahaha, that was so cheesy! I love it!', OK: 'Haha... okay.', ICK: 'Oh no.' },
    rude: { W: '...', OK: '...', ICK: "Wow. That's not okay." },
  },
  shy: {
    warm: { W: "Oh. That's... really nice of you to say.", OK: 'Th-thanks.', ICK: "Um. I'm not sure what to say." },
    curious: { W: "I don't usually get asked that. It's... nice that you did.", OK: "Oh. Um. It's hard to explain.", ICK: "That's... kind of a lot of questions." },
    banter: { W: "Heh. That's actually funny.", OK: 'Um. Ha.', ICK: "I don't really get it." },
    neg: { W: "...Okay, I'll allow it. Just this once.", OK: 'Um. Ouch.', ICK: 'That was kind of mean.' },
    bold: { W: "Oh. Um. Okay. You're very direct. I kind of like it.", OK: 'I... need a moment.', ICK: "That's too fast for me." },
    flat: { W: "Oh. Okay. That's fine.", OK: 'Right.', ICK: 'Oh. Okay then.' },
    tryhard: { W: 'That was... so bad. Heh.', OK: 'Um.', ICK: "Please don't." },
    rude: { W: '...', OK: '...', ICK: 'I think I am going to go.' },
  },
  smooth: {
    warm: { W: 'Careful. Say things like that and I might actually fall for you.', OK: "That's kind. Thank you.", ICK: 'Hm. Too intense, too soon.' },
    curious: { W: 'Good question. I like a person who listens.', OK: 'Maybe I will tell you someday.', ICK: "You're digging. I don't love that." },
    banter: { W: "Mm, you're quick. I like quick.", OK: 'Cute.', ICK: "That didn't land." },
    neg: { W: 'Oh, so we are playing. Okay. Game on.', OK: 'Hm. Bold.', ICK: "That's not how you win me over." },
    bold: { W: 'Confidence. Finally. Go on.', OK: 'We will see.', ICK: 'That was a bit much.' },
    flat: { W: 'Mysterious. Okay.', OK: 'Hm. Not much to work with.', ICK: 'Low effort. Next.' },
    tryhard: { W: "Ha. I've heard worse. Barely.", OK: 'Smooth. Almost.', ICK: 'Yikes.' },
    rude: { W: '...', OK: '...', ICK: 'Wow. No.' },
  },
  blunt: {
    warm: { W: "Honestly? That's really nice. Thanks.", OK: 'Okay. Thanks.', ICK: 'That felt fake.' },
    curious: { W: "Good question. Most people don't bother asking.", OK: "It's complicated.", ICK: 'Why do you care?' },
    banter: { W: 'Ha! Okay, you got me.', OK: 'Eh. Fair.', ICK: "That wasn't funny." },
    neg: { W: 'Ha! Okay, fair. Brutal but fair.', OK: 'Hm.', ICK: 'That was just rude.' },
    bold: { W: 'I like that you just said it.', OK: 'Hm. Maybe.', ICK: "Don't push." },
    flat: { W: "Well, that's honest.", OK: 'Okay.', ICK: "That's it? Boring." },
    tryhard: { W: "That's so bad it's good.", OK: 'No.', ICK: 'Please stop.' },
    rude: { W: '...', OK: '...', ICK: "That's it. I'm done." },
  },
};

/** A reply in their own voice. */
export const voiceReply = (voice, tone, outcome) => (VOICE_REPLY[voice] || VOICE_REPLY.dry)[tone]?.[outcome] ?? VOICE_REPLY.dry.flat[outcome];
