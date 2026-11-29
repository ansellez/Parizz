// Weather: each day has one. It changes how people feel (rain makes people hurry), nudges which kinds of replies land,
// and gives you something real to talk about. Pure rules: no rendering here (the world draws it from the name).
import { mulberry32 } from './rng.js';
import { ch } from './convos/common.js';

export const WEATHERS = ['sunny', 'cloudy', 'rain', 'fog', 'snow'];

export const WEATHER_INFO = {
  sunny: { icon: '☀️', label: 'Sunny' },
  cloudy: { icon: '☁️', label: 'Cloudy' },
  rain: { icon: '🌧️', label: 'Rain' },
  fog: { icon: '🌫️', label: 'Fog' },
  snow: { icon: '❄️', label: 'Snow' },
};

/** Day 1 is always a gentle sunny day so new players are not thrown into the rain. */
export function weatherFor(day, seed = 0) {
  if (day <= 1) return 'sunny';
  const r = mulberry32(((seed >>> 0) ^ Math.imul(day + 7, 0x9e3779b1)) >>> 0)();
  return r < 0.28 ? 'sunny' : r < 0.5 ? 'cloudy' : r < 0.78 ? 'rain' : r < 0.9 ? 'fog' : 'snow';
}

/** How the weather shifts each tone (added to the score). Small on purpose: it nudges, it never decides. */
export const WEATHER_MOD = {
  sunny: { warm: 0.2, curious: 0.1, banter: 0.4, neg: 0.2, bold: 0.3, flat: -0.3, tryhard: 0, rude: 0 },
  cloudy: {},
  rain: { warm: 0.4, curious: 0.3, banter: -0.2, neg: -0.3, bold: -0.4, flat: -0.3, tryhard: -0.3, rude: 0 },
  fog: { warm: 0.1, curious: 0.5, banter: -0.2, neg: -0.1, bold: -0.3, flat: 0, tryhard: -0.2, rude: 0 },
  snow: { warm: 0.4, curious: 0.2, banter: 0.5, neg: 0.2, bold: 0.2, flat: -0.5, tryhard: 0.1, rude: 0 },
};
export const weatherMod = (weather, tone) => WEATHER_MOD[weather]?.[tone] ?? 0;

/** Why the weather matters, in plain words (shown in the coaching after a reply). */
export const WEATHER_WHY = {
  sunny: 'It was a sunny day, and people are lighter and more playful in the sun.',
  rain: 'It was raining. People hurry and feel cosy, so sincere and curious replies land better than bold ones.',
  fog: 'It was foggy. Quiet, mysterious days suit curious questions better than loud, bold moves.',
  snow: 'It was snowing. Snow makes people playful and a little wide-eyed, so warmth and banter work well.',
  cloudy: '',
};

/** In bad weather more people are hurrying, so fewer are relaxed enough to chat. */
export function weatherOpenCut(weather) {
  return { sunny: 0.52, cloudy: 0.45, rain: 0.32, fog: 0.42, snow: 0.5 }[weather] ?? 0.45;
}
export function weatherBusyCut(weather, openCut) {
  return openCut + (weather === 'rain' ? 0.36 : 0.3);
}

// ---- something real to talk about: a short beat about today's weather, with four ways to answer
const WEATHER_BEATS = {
  sunny: {
    id: 'weather-sunny',
    line: "Isn't this a perfect day? It makes everyone a little nicer, don't you think?",
    choices: [
      ch('warm', "It really does. I'm glad I'm out in it, and I'm glad I ran into you."),
      ch('banter', "Careful, any sunnier and I might turn into a morning person."),
      ch('curious', 'What would you do with a perfect day like this?'),
      ch('bold', "Then don't waste it. Walk by the river with me?"),
      ch('flat', "It's fine."),
    ],
  },
  cloudy: {
    id: 'weather-cloudy',
    line: 'Another grey sky. It makes me want to stay in with a blanket all day.',
    choices: [
      ch('warm', "Honestly, that sounds nice. A grey day is a good day to be gentle with yourself."),
      ch('banter', "Grey is just sunshine in a very moody phase."),
      ch('curious', "What's your perfect grey-day plan? Tea, a film, a very long nap?"),
      ch('bold', "Then let me be the reason you don't stay in today."),
      ch('flat', 'Yeah. Grey.'),
    ],
  },
  rain: {
    id: 'weather-rain',
    line: "(shaking off the rain) Ugh, this weather! I really should have brought an umbrella.",
    choices: [
      ch('warm', "Come under mine. I'll walk you wherever you're going."),
      ch('banter', "I think Paris is just testing how committed we are."),
      ch('curious', "Where were you heading? I'll take the long way round if it helps."),
      ch('bold', 'Rain check on a coffee? Somewhere dry, with me.'),
      ch('flat', 'Yeah. Wet.'),
    ],
  },
  fog: {
    id: 'weather-fog',
    line: "It's so foggy I can barely see the end of the street. A bit mysterious, isn't it?",
    choices: [
      ch('curious', 'Mysterious how? Do you like days like this?'),
      ch('warm', "It's quiet. I like quiet days, and I like quiet company."),
      ch('banter', 'Great, now I can be dramatic and mysterious too.'),
      ch('neg', "You look like you're hiding a secret in all this fog. Go on, spill."),
      ch('flat', 'Hard to see.'),
    ],
  },
  snow: {
    id: 'weather-snow',
    line: "It's snowing! In Paris! I feel like a kid again.",
    choices: [
      ch('warm', "Your smile is the best part of the whole thing."),
      ch('banter', "Do snowball fights count as a hobby? Asking for a friend."),
      ch('curious', "What's your favourite thing about snow?"),
      ch('bold', "Quick, before it melts: hot chocolate with me?"),
      ch('flat', "It's cold."),
    ],
  },
};
export const weatherBeat = (weather) => WEATHER_BEATS[weather] || WEATHER_BEATS.cloudy;
