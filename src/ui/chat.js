// In-person chat after a successful approach. A scrolling transcript: they speak, you pick a reply,
// they answer what you said, and their body language shows how it landed. In Normal mode you read the body
// language; Easy mode also shows tone icons, the connection meter and instant feedback.
import { createConvo, refPoints } from '../game/convo.js';
import { ARCHETYPES } from '../game/convos/index.js';
import { TONE_INFO } from '../game/scoring.js';
import { getSettings } from '../game/settings.js';
import { ratingText } from '../game/approach.js';
import { addWRizz, addIck, addEvent, completeChat } from '../game/progress.js';
import { renderPortrait } from '../avatar/thumbs.js';
import { flash } from './toast.js';
import { annotate, esc } from './gloss.js';
import { insightFor, SKILLS, skillShort } from '../game/skills.js';
import { sfx } from '../audio.js';
import { showCoach as showCoachPanel, hideCoach } from './coach.js';
import { notifyTutorial } from './tutorial.js';

const VIBE_NAMES = { playful: '😏 playful (banter and teasing worked)', serious: '🤔 serious (sincere and curious worked)', tired: '😴 tired (gentle and low-key worked)', bright: '😊 bright (almost anything friendly worked)' };
const VERDICT = { W: 'W RIZZ ✨', OK: 'Mid 😐', ICK: 'ICK 😬' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * @param {{person:object, rel:object, player:object, town:object, day:number, rating:number, confidence:number,
 *          approach:object, friend:object|null, onEnd:(summary:object)=>void}} o
 */
export function startChat({ person, rel, player, town, day, rating, confidence, approach, friend, venue = 'street', vibe = 'bright', meterStart = null, weather = 'cloudy', onEnd }) {
  const avatars = town.enterChat(person.id);
  if (!avatars) return;
  setTimeout(() => notifyTutorial('chatStart'), 300);
  const convo = createConvo({ person, rel, playerName: player.name, day, rating, confidence, approach, friend, venue, vibe, meterStart, weather, plainOnly: getSettings().plainOnly });
  const arch = ARCHETYPES[person.archetype];
  const easy = getSettings().easy;
  const returning = !convo.first;

  const root = document.createElement('div');
  root.className = 'chat card';
  root.innerHTML = `
    <div class="chat-head">
      <img alt="" src="${renderPortrait(player, { focus: 'head', px: 96 })}">
      <div class="names">${esc(player.name)} 💬 ${esc(person.name)}
        <small title="${esc(arch.blurb)}">⭐ ${ratingText(person, rating, { known: rel.ratingKnown, easy })} · ${esc(arch.title)} · ${esc(arch.tagline)}${returning ? ` · met ${rel.met}×` : ''}${venue === 'vip' ? ' · 🥂 VIP lounge' : ''}</small></div>
      ${easy ? `<div class="meter" title="How well the chat is going"><i style="width:${convo.meter}%"></i></div>` : ''}
    </div>
    <div class="chat-log"></div>
    <div class="choices"></div>`;
  document.getElementById('ui').appendChild(root);
  const log = root.querySelector('.chat-log');
  const choicesEl = root.querySelector('.choices');
  const meterEl = root.querySelector('.meter i');
  let alive = true;
  const scroll = () => { log.scrollTop = log.scrollHeight; };

  function addBubble(cls, who, html) {
    const b = document.createElement('div');
    b.className = 'bubble ' + cls;
    b.innerHTML = (who ? `<span class="who">${esc(who)}</span>` : '') + html;
    log.appendChild(b);
    scroll();
    return b;
  }

  /** After each reply: a plain explanation of why it worked (or didn't), and what might have worked better. */
  function showCoach(c, said) {
    showCoachPanel(c, { said });
  }

  function showTell(tell) {
    if (!tell) return;
    avatars.match.setPose(tell.pose);
    avatars.match.setExpression(tell.expr, 8);
    town.setEmote(person.id, tell.emoji);
    addBubble('tell ' + (tell.valence || 'neutral'), '', `<span class="tell-emoji">${tell.emoji}</span> ${esc(tell.text)}`);
  }

  async function theirLine(view) {
    if (view.kind === 'event') {
      avatars.player.setExpression('shocked', Infinity);
      avatars.match.setExpression('shocked', Infinity);
      avatars.match.setPose('neutral');
      flash('PLOT TWIST!', 'event');
      addBubble('event', '', annotate(view.line));
    } else {
      avatars.player.setExpression('neutral');
      addBubble('them', view.speaker ? `${person.name}'s friend (${view.speaker})` : person.name, annotate(view.line));
    }
  }

  function showChoices(view) {
    choicesEl.innerHTML = view.choices
      .map((c, i) => {
        const t = TONE_INFO[c.tone];
        return `<button class="choice" data-i="${i}">${easy ? `<span class="tone" title="${t.label}">${t.icon}</span>` : `<span class="num">${i + 1}.</span>`}<span>${annotate(c.text)}</span></button>`;
      })
      .join('');
    choicesEl.querySelectorAll('.choice').forEach((b) => b.addEventListener('click', () => pick(Number(b.dataset.i), view)));
    scroll();
  }

  let busy = false;
  async function pick(i, view) {
    if (busy || !alive) return;
    busy = true;
    const label = view.choices[i];
    choicesEl.innerHTML = '';
    addBubble('me', player.name, annotate(view.kind === 'event' ? `(${label.text})` : label.text));
    const res = convo.choose(i);

    if (!res.isFriend) {
      if (res.outcome === 'W') { addWRizz(1); sfx('win'); }
      if (res.outcome === 'ICK') { addIck(1); sfx('ick'); }
    }
    if (res.isEvent) addEvent();
    if (easy) { // instant feedback only in Easy mode: in Normal you read their body language instead
      avatars.player.setExpression(res.expr, 3);
      if (res.outcome === 'W') flash('W RIZZ ✨', 'win');
      if (res.outcome === 'ICK') flash('ICK 😬', 'ick');
      if (meterEl) meterEl.style.width = res.meter + '%';
    }

    await sleep(650);
    if (!alive) return;
    if (res.isEvent) avatars.match.setExpression(res.expr, 4);
    const bubble = addBubble('them', res.isFriend ? `${person.name}'s friend` : person.name, annotate(res.reply));
    if (easy) bubble.insertAdjacentHTML('beforeend', `<span class="verdict ${res.outcome}">${VERDICT[res.outcome]}</span>`);
    if (easy && !res.isFriend && !res.isEvent && SKILLS[res.tone]) bubble.insertAdjacentHTML('beforeend', `<span class="skill-hint">💡 ${esc(skillShort(res.tone, getSettings().plainOnly))}: ${esc(res.outcome === 'W' ? SKILLS[res.tone].works || SKILLS[res.tone].fails : SKILLS[res.tone].fails)}</span>`);
    if (res.referenced) bubble.insertAdjacentHTML('beforeend', `<span class="verdict W">🧠 You remembered what they said: +${refPoints(rating)} points</span>`);
    if (res.coach && getSettings().coach) showCoach(res.coach, res.text);
    notifyTutorial('replied');
    if (res.achieved === 'number') sfx('number');
    if (res.achieved === 'number') bubble.insertAdjacentHTML('beforeend', `<span class="verdict W">📱 Got ${esc(person.name)}'s number</span>`);
    if (res.achieved === 'meetup') bubble.insertAdjacentHTML('beforeend', `<span class="verdict W">💌 Plan made for tomorrow</span>`);
    await sleep(350);
    showTell(res.tell);

    await sleep(850);
    if (!alive) return;
    if (res.ended) return finish();
    const next = convo.advance(res.outcome);
    if (next) {
      await theirLine(next);
      await sleep(250);
      showChoices(next);
      busy = false;
    } else finish();
  }

  function finish() { renderEnd(null); }

  const backLabel = venue === 'club' ? 'Back to the dance floor' : venue === 'vip' ? 'Back to the club' : 'Back to the street';

  /** The result card. vip is null, or what happened when you asked her to the VIP lounge. */
  function renderEnd(vip) {
    const s = convo.summary();
    avatars.player.setExpression(s.ended || s.tier === 'flop' ? 'cringe' : 'happy', 4);
    avatars.match.setPose(s.ended ? 'turned' : 'neutral');
    avatars.match.setExpression(s.ended ? 'cringe' : s.tier === 'flop' ? 'neutral' : 'happy', 4);
    const headline = s.pushed ? `🚫 ${person.name} ended the conversation.`
      : s.ended ? `${person.name} ended the conversation.`
      : vip?.accepted ? `🥂 ${person.name} said yes to the VIP lounge.`
      : s.gotNumber ? `📱 You got ${person.name}'s number!`
      : s.setMeetup ? `💌 You have a plan with ${person.name}.`
      : s.tier === 'connect' ? `💛 ${person.name} really enjoyed that.`
      : s.tier === 'friend' ? `🙂 It was nice. ${person.name} is warming up.`
      : `😬 It didn't quite click this time.`;
    const hint = s.pushed ? 'Pushing after someone has said no is never rewarded. They will be wary of you for a few days.'
      : s.ended ? 'Two awkward moments in a row, and they decided to go. Read the body language and adjust sooner.'
      : vip?.accepted ? 'It is quieter there, so you can actually hear each other. Go as a guest: stay curious and keep it respectful.'
      : vip && !vip.accepted ? 'They said no, and that is a full answer. No penalty for asking kindly. Respect it and move on.'
      : s.gotNumber ? 'Open your phone (📱 or T) to text them.'
      : s.tier === 'flop' ? 'People remember what happens. Try again another day with a different approach.'
      : 'Find them again on another day, because they will remember this.';
    let buttons;
    if (vip?.accepted) buttons = `<button class="btn pink big" id="chat-go-vip">🥂 Go to the VIP lounge</button><button class="btn ghost" id="chat-back">Maybe later</button>`;
    else if (s.vipOk) buttons = `<button class="btn pink big" id="chat-vip">🥂 Invite ${esc(person.name)} somewhere quieter (VIP)</button><p class="small">Ask once, kindly. If ${esc(person.name)} says no, that is the answer.</p><button class="btn mint" id="chat-back">${backLabel}</button>`;
    else if (vip && !vip.accepted && !s.ended) buttons = `<button class="btn mint big" id="chat-back">${backLabel}</button><button class="btn ghost tiny" id="chat-vip-again" title="They already said no. Asking again counts as pushing.">Ask again anyway (they already said no)</button>`;
    else buttons = `<button class="btn mint big" id="chat-back">${backLabel}</button>`;
    choicesEl.innerHTML = `
      <div class="result">
        <h2>${headline}</h2>
        <p>${esc(hint)}</p>
        <p class="insight">💡 ${esc(insightFor(s, getSettings().plainOnly))}</p>
        <p class="small">Mood today: <b>${VIBE_NAMES[s.vibe] || ''}</b> · they said it all in their <b>${esc(s.voice)}</b> voice</p>
        <p class="small">⭐ Rating: <b>${rating}</b> · Great moments: <b>${s.w}</b> · Cringe moments: <b>${s.ick}</b> · Connection: <b>${s.meter}%</b></p>
        ${buttons}
      </div>`;
    scroll();
    const end = (goVip) => { alive = false; hideCoach(); root.remove(); completeChat(s.gotNumber); onEnd(convo.summary(), { goVip }); };
    root.querySelector('#chat-back')?.addEventListener('click', () => end(false));
    root.querySelector('#chat-go-vip')?.addEventListener('click', () => end(true));
    const ask = async (button) => {
      button.disabled = true;
      addBubble('me', player.name, esc("It's loud in here. Want to go somewhere quieter? The VIP lounge is free. No pressure at all."));
      await sleep(700);
      const r = convo.askVip();
      addBubble('them', person.name, annotate(r.reply));
      avatars.match.setExpression(r.accepted ? 'happy' : r.pushed ? 'cringe' : 'neutral', 4);
      await sleep(500);
      renderEnd(r);
    };
    root.querySelector('#chat-vip')?.addEventListener('click', (e) => ask(e.currentTarget));
    root.querySelector('#chat-vip-again')?.addEventListener('click', (e) => ask(e.currentTarget));
  }

  // keyboard: 1-4 pick a reply
  const onKey = (e) => {
    const n = Number(e.key);
    if (n >= 1 && n <= 4) choicesEl.querySelectorAll('.choice')[n - 1]?.click();
    if (e.key === 'Enter') root.querySelector('#chat-back')?.click();
  };
  window.addEventListener('keydown', onKey);
  const cleanup = new MutationObserver(() => { if (!root.isConnected) { window.removeEventListener('keydown', onKey); cleanup.disconnect(); } });
  cleanup.observe(document.getElementById('ui'), { childList: true });

  (async () => {
    showTell(convo.openingTell());
    await sleep(500);
    await theirLine(convo.current());
    await sleep(250);
    showChoices(convo.current());
  })();
}
