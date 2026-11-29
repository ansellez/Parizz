// The approach: read them from a distance, pick an opener, and see whether they give you a chance.
// The result scores points (rating x how it went, with a streak bonus) and moves your confidence.
import { openerChoices, resolveApproach, openerScore, subst, MOOD_TEXT, MOOD_POSE, CLUB_MOOD_TEXT, CLUB_MOOD_POSE, clubShout, ratingText, setValue, MOOD_MULT, VIBE_TELL, VIBE_LIKES, showsVibe } from '../game/approach.js';
import { recordApproach } from '../game/run.js';
import { ARCHETYPES } from '../game/convos/index.js';
import { TONE_INFO } from '../game/scoring.js';
import { getSettings } from '../game/settings.js';
import { renderPortrait } from '../avatar/thumbs.js';
import { flash } from './toast.js';
import { esc } from './gloss.js';
import { coachFor } from '../game/coach.js';
import { showCoach, hideCoach } from './coach.js';
import { notifyTutorial } from './tutorial.js';
import { personTaste } from '../game/people.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const EASY_TIP = {
  open: 'Tip: they seem relaxed, so most friendly openers will work.',
  busy: 'Tip: they look busy. A respectful "sorry to interrupt" or a real question gets through best.',
  closed: 'Tip: they look closed off. Lines and teasing will backfire. Go gentle, or skip them.',
};

/**
 * @param {{person:object, rating:number, mood:string, confidence:number, wary:boolean, known:boolean, player:object, town:object, onResult:(r:object)=>void}} o
 */
export function startApproach({ person, rating, mood, vibe = 'bright', weather = 'cloudy', confidence, wary, known, player, town, venue = 'street', onResult }) {
  const avatars = town.enterChat(person.id);
  if (!avatars) return;
  const easy = getSettings().easy;
  const club = venue === 'club';
  const startPose = (club ? CLUB_MOOD_POSE : MOOD_POSE)[mood][0];
  if (startPose === 'dance') avatars.match.setDance(true); else avatars.match.setPose(startPose);
  const choices = openerChoices().map((c) => ({ ...c, text: club ? clubShout(c.text) : c.text }));
  const arch = ARCHETYPES[person.archetype];

  const root = document.createElement('div');
  root.className = 'chat card';
  root.innerHTML = `
    <div class="chat-head">
      <img alt="" src="${renderPortrait(player, { focus: 'head', px: 96 })}">
      <div class="names">Approach ${esc(person.name)}<small>⭐ ${ratingText(person, rating, { known, easy })} · ${esc(arch.tagline)} · worth up to ${setValue(rating, mood)} pts</small></div>
      <div class="set-pill" title="Your confidence">💪 ${confidence}</div>
    </div>
    <div class="chat-log"></div>
    <div class="choices"></div>`;
  document.getElementById('ui').appendChild(root);
  const log = root.querySelector('.chat-log'), choicesEl = root.querySelector('.choices');
  const add = (cls, who, text) => {
    const b = document.createElement('div');
    b.className = 'bubble ' + cls;
    b.innerHTML = (who ? `<span class="who">${esc(who)}</span>` : '') + esc(text);
    log.appendChild(b); log.scrollTop = log.scrollHeight;
  };

  const moodEmoji = { open: club ? '🎶' : '🙂', busy: '📱', closed: '😒' }[mood];
  town.setEmote(person.id, moodEmoji);
  add('tell', '', `${moodEmoji} ${subst((club ? CLUB_MOOD_TEXT : MOOD_TEXT)[mood], person)}`);
  if (easy || showsVibe(person)) add('tell', '', `${VIBE_TELL[vibe].emoji} ${subst(VIBE_TELL[vibe].text, person)}`); // their mood today, if they show it
  if (wary) add('tell', '', `${subst('{S}', person)} remembers how the last chat ended, and keeps {p} distance.`.replace('{p}', person.gender === 'man' ? 'his' : 'her'));
  if (easy) add('hint', '', EASY_TIP[mood]);
  choicesEl.innerHTML = choices
    .map((c, i) => `<button class="choice" data-i="${i}">${easy ? `<span class="tone" title="${TONE_INFO[c.tone].label}">${TONE_INFO[c.tone].icon}</span>` : `<span class="num">${i + 1}.</span>`}<span>${esc(c.text.replaceAll('{me}', player.name))}</span></button>`)
    .join('');
  choicesEl.querySelectorAll('.choice').forEach((b) => b.addEventListener('click', () => pick(Number(b.dataset.i))));

  let busy = false;
  async function pick(i) {
    if (busy) return;
    busy = true;
    const opener = choices[i];
    choicesEl.innerHTML = '';
    add('me', player.name, opener.text.replaceAll('{me}', player.name));
    const res = resolveApproach({ person, rating, mood, confidence, opener, wary, vibe, weather });
    const scored = recordApproach(res.outcome, rating, { moodMult: MOOD_MULT[mood], goodRead: res.goodRead });
    await sleep(700);
    avatars.match.setDance(false);
    if (res.outcome === 'shutdown') { avatars.match.setPose(mood === 'closed' ? 'crossed' : 'turned'); avatars.match.setExpression('cringe', 4); }
    else if (res.outcome === 'hook') { avatars.match.setPose('open'); avatars.match.setExpression('happy', 4); }
    else { avatars.match.setPose('neutral'); avatars.match.setExpression('neutral'); }
    add('them', person.name, res.reply);
    {
      const verdict = res.outcome === 'hook' ? 'W' : res.outcome === 'polite' ? 'OK' : 'ICK';
      const base = (o) => openerScore({ person, rating, mood, confidence, opener: o, wary, vibe, weather });
      showCoach(coachFor({
        tone: opener.tone, outcome: verdict, person, taste: personTaste(person), rating, conf: confidence, vibe, weather, mood, wary, plainOnly: getSettings().plainOnly,
        options: choices.map((o) => o.tone), scoreOf: (tone) => base(choices.find((o) => o.tone === tone)),
      }), { said: opener.text.replaceAll('{me}', player.name), title: 'Your opener' });
    }
    if (scored.gained) flash(`+${scored.gained} set points${scored.readBonus ? ' · good read 🧠' : ''}${scored.streak > 1 ? ` · ${scored.streak} in a row 🔥` : ''}`, 'win');
    else if (res.outcome === 'shutdown') flash('Shut down 😬', 'ick');
    await sleep(900);
    const label = res.outcome === 'shutdown' ? 'Walk away' : 'Keep talking →';
    const note = res.outcome === 'shutdown'
      ? `${person.name} isn't interested right now. Confidence −8.`
      : (res.outcome === 'hook' ? `A strong start! +${scored.gained} points.` : `They'll give you a chance. +${scored.gained} points.`) + (scored.readBonus ? ` 🧠 Good read: you matched their ${vibe} mood.` : '') + (MOOD_MULT[mood] > 1 ? ` (${mood} people pay ×${MOOD_MULT[mood]})` : '');
    choicesEl.innerHTML = `<div class="result"><p>${esc(note)}</p><button class="btn ${res.outcome === 'shutdown' ? 'white' : 'mint'}" id="ap-go">${label}</button></div>`;
    notifyTutorial('opener', { outcome: res.outcome });
    root.querySelector('#ap-go').addEventListener('click', () => { root.remove(); if (res.outcome === 'shutdown') hideCoach(); onResult({ ...res, scored }); });
  }
}
