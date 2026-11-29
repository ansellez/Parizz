import './style.css';
import { Town } from './world/town.js';
import { createMenu } from './ui/menu.js';
import { createHud } from './ui/hud.js';
import { openCreator } from './ui/creator.js';
import { startApproach } from './ui/approach.js';
import { startChat } from './ui/chat.js';
import { openPhone, phoneOpen, closePhone, unreadCount } from './ui/phone.js';
import { openSettings } from './ui/settings.js';
import { openGlossary } from './ui/gloss.js';
import { showDaySummary } from './ui/day.js';
import { openDating } from './ui/dating.js';
import { celebrateUnlocks, toast, flash, blackout } from './ui/toast.js';
import { playClubIntro } from './ui/clubIntro.js';
import { playEnding } from './ui/ending.js';
import { startGuidedTutorial, tutorialActive, tutorialSeen, notifyTutorial, stopTutorial } from './ui/tutorial.js';
import { openDev } from './ui/dev.js';
import { playFlashback, flashbackActive, primeSong } from './ui/flashback.js';
import { addWRizz, addEvent, completeChat } from './game/progress.js';
import { earnCharm } from './game/charms.js';
import { openHistory } from './ui/records.js';
import { addStats } from './game/skills.js';
import { startClubMusic, stopClubMusic, setClubMuffled, sfx } from './audio.js';
import { loadAvatar, hasSavedAvatar, saveAvatar } from './avatar/state.js';
import { lookFor, randomExtra } from './avatar/npc.js';
import { collectNewUnlocks } from './avatar/unlocks.js';
import { ARCHETYPES } from './game/convos/index.js';
import { groupFor } from './game/convos/groups.js';
import { loadPool, generatePool, savePool, ratingFor, performerPeople } from './game/people.js';
import { createPhase2, seedCandidates } from './game/phase2.js';
import { getRel, saveRels, resetRels } from './game/relations.js';
import { getDay, ensureCrowd, pickClubCrowd, nextDay, resetDays, tickClock, dayFraction, saveDay, PHASE1_DAYS, DAY_SECONDS } from './game/days.js';
import { getRun, onRun, resetRun, adjustConfidence, addPoints, markNumber, checkClub, checkPerformers, addRunSkills, startNewDay, CLUB_THRESHOLD, PERFORMER_THRESHOLD } from './game/run.js';
import { moodFor, clubMoodFor, vibeFor, ratingText } from './game/approach.js';
import { getSettings, onSettings } from './game/settings.js';
import { mulberry32 } from './game/rng.js';
import { morningTexts } from './game/texts.js';
import { weatherFor, WEATHER_INFO } from './game/weather.js';
import { refPoints } from './game/convo.js';

let avatar = loadAvatar();
let pool = loadPool(avatar.lookingFor);
let todayLog = [];
let todaySkills = {}; // how each skill went today, for the end-of-day lesson

const labels = document.createElement('div');
labels.className = 'labels';
document.getElementById('ui').prepend(labels);

const town = new Town(document.getElementById('world'), labels, avatar);

// Where each kind of person tends to be found.
const ANCHOR = { barista: 'cafe', baker: 'bakery', busker: 'plaza', artist: 'park', bookseller: 'quay', runner: 'park' };

/** Today's weather: a different one most days. It shapes who has time to talk, what lands, and the picture. */
let devWeather = null, devFreeze = false; // dev tab overrides
const todaysWeather = () => devWeather || weatherFor(getDay().num, pool.seed ?? 0);

function statusOf(person) {
  const rel = getRel(person.id);
  return {
    met: rel.met > 0, number: rel.number, meetup: !!(rel.meetup && rel.meetup.day === getDay().num),
    ratingText: ratingText(person, ratingFor(person), { known: rel.ratingKnown, easy: getSettings().easy }),
  };
}

function populate() {
  const day = getDay().num;
  const weather = todaysWeather();
  town.setWeather(weather);
  hud.setWeather(WEATHER_INFO[weather]);
  const ids = ensureCrowd(pool, getRel);
  const entries = ids.map((id) => pool.people.find((p) => p.id === id)).filter(Boolean).map((person) => {
    const grp = groupFor(person, day);
    return {
      person, data: lookFor(person), anchorKind: ANCHOR[person.archetype] || 'plaza', status: statusOf(person),
      mood: moodFor(person, day, weather),
      friend: grp ? { role: grp.role, data: randomExtra(mulberry32(((person.seed ?? 0) ^ Math.imul(day, 97)) >>> 0)) } : null,
    };
  });
  town.setCrowd(entries, day);

  // the club's regulars: mostly dancing on the floor, some at the bar, some on the sofas
  const clubIds = pickClubCrowd(pool, getRel, day);
  const clubEntries = clubIds.map((id) => pool.people.find((p) => p.id === id)).filter(Boolean).map((person) => {
    const mood = clubMoodFor(person, day);
    const grp = groupFor(person, day);
    return {
      person, data: lookFor(person), anchorKind: mood === 'open' ? 'floor' : mood === 'busy' ? 'bar' : 'lounge', status: statusOf(person), mood,
      friend: grp ? { role: grp.role, data: randomExtra(mulberry32(((person.seed ?? 0) ^ Math.imul(day, 131)) >>> 0)) } : null,
    };
  });
  // the stage performers wait in the lounges beside the stage (roped off until you have the points)
  const perfEntries = performerPeople(pool).map((person) => ({ person, data: lookFor(person), anchorKind: 'performers', status: statusOf(person), mood: clubMoodFor(person, day), friend: null }));
  town.setPerformersUnlocked(getRun().performersOpen, PERFORMER_THRESHOLD);
  town.setClubCrowd([...clubEntries, ...perfEntries], day);
}

const hud = createHud({
  onWardrobe: () => openWardrobe('town'),
  onMenu: () => showMenu(),
  onPrompt: () => town.nearby && interact(town.nearby),
  onView: () => town.toggleView(),
  onWords: () => openGlossary(),
  onSettings: () => openSettings(),
  onPhone: () => togglePhone(),
  onEndDay: () => endDay(),
  onHelp: () => runTutorial(),
});
hud.setView(town.view);
town.onView = (v) => hud.setView(v);
town.onPhoneKey = () => togglePhone();
town.onBasket = (n) => { flash('🏀 SWISH!', 'win'); if (n % 3 === 0) toast(`🏀 ${n} baskets! Smooth.`, 2400); };
onRun(() => refreshHud());
onSettings(() => refreshStatuses()); // Easy mode shows exact ratings

function refreshHud() {
  const d = getDay();
  hud.setDay(d.num, PHASE1_DAYS, dayFraction(), DAY_SECONDS - d.clock);
  hud.setRun(getRun(), CLUB_THRESHOLD, PERFORMER_THRESHOLD);
  hud.setUnread(unreadCount(pool));
}

// The day clock runs in real seconds, including during chats (it only pauses in menus, the phone and the wardrobe).
let hudAcc = 0;
let flashbackBusy = false; // the secret flashback is running (including the moments before and after it)
let dateActive = false; // a Phase 2 date is happening in the world (the street clock is off)
let pendingEnd = false; // the clock ran out in the middle of a chat: the day ends when it does
const warned = { w30: false, w10: false };
town.onTick = (dt) => {
  if (dateActive || devFreeze || tutorialActive() || flashbackActive() || flashbackBusy) return;
  const over = tickClock(dt);
  town.setTimeOfDay(dayFraction());
  hudAcc += dt;
  if (hudAcc > 0.2) { hudAcc = 0; refreshHud(); }
  const left = DAY_SECONDS - getDay().clock;
  if (left <= 30 && !warned.w30) { warned.w30 = true; flash('⏱ 30 SECONDS LEFT', 'event'); }
  if (left <= 10 && !warned.w10) { warned.w10 = true; flash('⏱ 10 SECONDS!', 'ick'); }
  if (over) {
    if (town.mode === 'play') endDay();
    else if (!pendingEnd) { pendingEnd = true; flash('⏱ TIME IS UP', 'ick'); toast('Finish this chat. The day ends right after.', 3200); }
  }
};

const menu = createMenu({
  onPlay: () => (hasSavedAvatar() ? enterTown() : openWardrobe('menu', { firstTime: true })),
  onWardrobe: () => openWardrobe('menu'),
  onDev: () => openDev(devApi),
  onHow: () => runTutorial(),
  onReset: () => {
    for (const k of Object.keys(localStorage)) if (k.startsWith('rizz.')) localStorage.removeItem(k);
    location.reload();
  },
});

// ---- screens ------------------------------------------------------------
function showMenu() {
  stopTutorial();
  closePhone();
  town.setMode('orbit');
  hud.show(false);
  hud.setPrompt(null);
  menu.show(true);
}

function enterTown() {
  menu.show(false);
  hud.show(true);
  refreshHud();
  town.setMode('play');
  if (!tutorialSeen()) runTutorial();
}

function newRun() {
  resetRun(); resetDays(); resetRels();
  pool = generatePool(avatar.lookingFor);
  savePool(pool);
  todayLog = [];
  todaySkills = {};
  if (town.zone === 'club') { stopClubMusic(); town.enterZone('street'); }
  town.setClubOpen(false);
  populate();
  refreshHud();
  town.setTimeOfDay(0, true);
}

function applyAvatar(a) {
  const prefChanged = a.lookingFor !== pool.lookingFor;
  avatar = a;
  town.setPlayerData(a);
  if (a.accessories?.includes('accessory_basketball')) toast('🏀 Press B to dribble and F to shoot. The hoop is in the plaza.', 4200);
  if (prefChanged) {
    newRun();
    toast('💘 Everyone on the street is new now.', 3200);
  }
}

function openWardrobe(from, { firstTime = false } = {}) {
  const prevMode = town.mode;
  town.setMode('paused');
  hud.setPrompt(null);
  const back = () => (from === 'menu' ? (firstTime ? null : showMenu()) : town.setMode(prevMode === 'chat' ? 'play' : prevMode));
  openCreator({
    avatar,
    firstTime,
    onDone: (a) => {
      applyAvatar(a);
      if (firstTime) enterTown(); else back();
    },
    onCancel: back,
  });
}

function togglePhone() {
  if (dateActive) return;
  if (phoneOpen()) { closePhone(); return; }
  if (town.mode !== 'play') return;
  town.setMode('paused');
  hud.setPrompt(null);
  openPhone({
    pool, player: avatar, day: getDay().num,
    onChange: () => { refreshHud(); refreshStatuses(); },
    onClose: () => town.setMode('play'),
  });
}

function refreshStatuses() {
  for (const e of town.npcs) if (e.kind === 'person') town.setStatus(e.id, statusOf(e.person));
}

// ---- approaching people --------------------------------------------------
function interact(info) {
  if (town.mode !== 'play') return;
  if (info.type === 'datespot') return arriveDate?.();
  if (dateActive) return;
  if (info.type === 'person') notifyTutorial('approachStart');
  if (info.type === 'keepsake') return pickUpKeepsake();
  if (info.type === 'wardrobe') return openWardrobe('town');
  if (info.type === 'locked') return toast(`🎭 The performers will talk to you once you have ${PERFORMER_THRESHOLD} points.`, 3200);
  if (info.type === 'clubdoor') return enterClub();
  if (info.type === 'clubexit') return leaveClub();
  const person = pool.people.find((p) => p.id === info.id);
  if (!person) return;
  const rel = getRel(person.id);
  const day = getDay().num;
  if (rel.lastDay === day) { toast(`You already spoke to ${person.name} today. Give them space and try again tomorrow.`, 3200); return; }
  const rating = ratingFor(person);
  if (person.venue === 'stage' && !getRun().performersOpen) { toast(`🎭 The performers will talk to you once you have ${PERFORMER_THRESHOLD} points.`, 3200); return; }
  const venue = person.venue === 'club' || person.venue === 'stage' ? 'club' : 'street';
  const weather = todaysWeather();
  const mood = venue === 'club' ? clubMoodFor(person, day) : moodFor(person, day, weather);
  const vibe = vibeFor(person, day);
  hud.setPrompt(null);

  startApproach({
    person, rating, mood, vibe, weather, confidence: getRun().confidence, wary: (rel.waryUntil ?? -1) > day, known: rel.ratingKnown, player: avatar, town, venue,
    onResult: (res) => {
      if (res.outcome === 'shutdown') { // it ends here: they turn away and won't talk again today
        rel.lastDay = day;
        saveRels();
        todayLog.push({ name: person.name, tier: 'flop', gotNumber: false, setMeetup: false });
        afterApproach();
        return;
      }
      startChat({
        person, rel, player: avatar, town, day, rating, confidence: getRun().confidence,
        approach: { outcome: res.outcome, mood }, friend: groupFor(person, day), venue, vibe, weather,
        onEnd: (s, { goVip } = {}) => {
          saveChat(person, rel, s, rating, day);
          if (goVip) return goVip_(person, rel, rating, day, vibe, s.meter);
          afterApproach(person.id);
          celebrateUnlocks(collectNewUnlocks(), { onWardrobe: () => openWardrobe('town') });
        },
      });
    },
  });
}

/** Remember what happened in a chat: rapport, number, plans and what each person will bring up next time. */
function saveChat(person, rel, s, rating, day, { vip = false } = {}) {
  const wasDate = !!(rel.meetup && rel.meetup.day === day);
  if (!vip) rel.met += 1; // the VIP chat is the same night, not a new meeting
  rel.lastDay = day;
  rel.rapport = s.meter;
  rel.ratingKnown = true; // after talking you know their real rating
  if (s.pushed) rel.waryUntil = day + 3;
  if (s.gotNumber) { rel.number = true; addPoints(rating); markNumber(); }
  if (s.referenced) { const pts = s.referenced * refPoints(rating); addPoints(pts); toast(`🧠 ${person.name} noticed you remembered. +${pts} points`, 3200); }
  if (wasDate && !vip) { rel.dates += 1; rel.meetup = null; }
  if (s.setMeetup) rel.meetup = { day: day + 1, place: ARCHETYPES[person.archetype].placeLabel };
  rel.memories = [...rel.memories, ...s.memories].slice(-6);
  rel.seen = [...new Set([...rel.seen, ...s.usedBeatIds])];
  adjustConfidence(s.confDelta);
  addRunSkills(s.toneStats);
  addStats(todaySkills, s.toneStats);
  saveRels();
  todayLog.push({ name: person.name, tier: s.tier, gotNumber: s.gotNumber, setMeetup: s.setMeetup, vip });
}

function afterApproach(id) {
  if (id) { const p = pool.people.find((x) => x.id === id); town.setStatus(id, statusOf(p)); }
  else refreshStatuses();
  refreshHud();
  town.setMode('play');
  if (checkPerformers()) { // 300 points: the stage performers will talk to you now
    town.setPerformersUnlocked(true, PERFORMER_THRESHOLD);
    flash('🎭 PERFORMERS UNLOCKED', 'win');
    toast('🎭 The club performers will talk to you now. Look for the lounges beside the stage.', 5200);
  }
  if (pendingEnd) { pendingEnd = false; setTimeout(() => endDay(), 300); return; }
  if (checkClub()) {
    town.setClubOpen(true);
    setTimeout(() => { hud.setPrompt(null); playClubIntro({ town, onDone: () => { refreshHud(); toast('🎉 Le Club is open! Find the glowing door on the east side of the city.', 5200); } }); }, 400);
  }
}

// ---- the VIP lounge: a quieter place to talk, only if she said yes -------------------
async function goVip_(person, rel, rating, day, vibe, meter) {
  hud.setPrompt(null);
  town.setMode('paused');
  await blackout(() => { town.enterVip(person.id); setClubMuffled(true); });
  startChat({
    person, rel, player: avatar, town, day, rating, confidence: getRun().confidence,
    approach: null, friend: null, venue: 'vip', vibe, meterStart: meter,
    onEnd: async (s) => {
      saveChat(person, rel, s, rating, day, { vip: true });
      if (s.tier === 'connect') { const bonus = Math.round(rating * 1.5); addPoints(bonus); toast(`🥂 A real connection in the VIP lounge: +${bonus} points`, 3600); }
      town.setMode('paused');
      await blackout(() => { town.leaveVip(); setClubMuffled(false); });
      afterApproach(person.id);
      town.setMode('play');
      celebrateUnlocks(collectNewUnlocks(), { onWardrobe: () => openWardrobe('town') });
    },
  });
}

// ---- the nightclub -----------------------------------------------------------
async function enterClub() {
  if (!getRun().clubOpen) { toast('The door is shut. Keep earning set points on the street to get in.', 3400); return; }
  hud.setPrompt(null);
  town.setMode('paused');
  await blackout(() => { town.enterZone('club'); startClubMusic(); });
  toast(getRun().performersOpen ? '🎭 The performers (gold name tags) are in the lounges either side of the stage.' : '🎭 The performers by the stage unlock at 300 points.', 4800);
  town.setMode('play');
  refreshStatuses();
}

async function leaveClub(quick = false) {
  const go = () => { town.enterZone('street'); stopClubMusic(); };
  if (quick) { go(); return; }
  hud.setPrompt(null);
  town.setMode('paused');
  await blackout(go);
  town.setMode('play');
}

// ---- days and phases -------------------------------------------------------
function endDay() {
  stopTutorial();
  if (town.mode !== 'play') return;
  const d = getDay();
  const last = d.num >= PHASE1_DAYS;
  if (town.zone === 'club') leaveClub(true);
  town.setMode('paused');
  hud.setPrompt(null);
  showDaySummary({
    day: d.num, log: todayLog, last, skills: todaySkills,
    onNext: () => {
      if (last) return finishPhase1();
      const newDay = nextDay(pool, getRel);
      warned.w30 = false; warned.w10 = false; pendingEnd = false;
      todayLog = [];
      todaySkills = {};
      startNewDay();
      // anyone you arranged to meet but didn't see is a little disappointed
      for (const p of pool.people) {
        const rel = getRel(p.id);
        if (rel.meetup && rel.meetup.day < newDay) {
          rel.rapport = Math.max(0, rel.rapport - 10);
          rel.thread.push({ from: 'them', text: `I waited ${rel.meetup.place === 'the bakery' ? 'at' : 'by'} ${rel.meetup.place} for a while. I guess something came up?`, day: newDay });
          rel.meetup = null;
        }
      }
      const texts = morningTexts(pool, getRel, newDay, avatar.name);
      saveRels();
      populate();
      town.setTimeOfDay(0);
      town.setMode('play');
      refreshHud();
      flash(`☀ Day ${newDay}`, 'win');
      if (texts) setTimeout(() => toast(`📱 ${texts} new text${texts > 1 ? 's' : ''} this morning.`, 3200), 900);
    },
  });
}

/** After the last street day: a recap, then Phase 2 with everyone you built enough rapport with. */
function finishPhase1() {
  const run = getRun();
  const candidates = seedCandidates({ people: pool.people, ratingOf: ratingFor, relOf: getRel, want: 3 });
  const m = document.createElement('div');
  m.className = 'modal day-modal';
  m.innerHTML = `
    <div class="card" style="max-width:480px;width:calc(100% - 24px);text-align:left">
      <h2 style="margin-top:0;text-align:center">Phase 1 complete 🌆</h2>
      <div class="day-list">
        <div class="day-row"><b>Approaches</b><span>${run.approaches} (${run.hooks} strong, ${run.polite} polite, ${run.shutdowns} shut down)</span></div>
        <div class="day-row"><b>Best streak</b><span>${run.bestStreak} in a row</span></div>
        <div class="day-row"><b>Street points</b><span>⭐ ${run.points}</span></div>
        <div class="day-row"><b>Numbers collected</b><span>📱 ${run.numbers}</span></div>
      </div>
      <p style="font-weight:800;margin:10px 0 4px">Dating candidates (${candidates.length}):</p>
      <div class="day-list">${candidates.map((c) => `<div class="day-row"><b>${c.name}</b><span>⭐ ${c.rating}</span></div>`).join('')}</div>
      <div class="row"><button class="btn mint big">Start Phase 2 💘</button></div>
    </div>`;
  m.querySelector('button').onclick = () => { m.remove(); startPhase2(candidates); };
  document.getElementById('ui').appendChild(m);
}

// ---- Phase 2 dates in the real city: walk to the place together, then talk there -------------
let arriveDate = null;
const DATE_SPOT = {
  cafe: () => town.anchors.cafe[0], seine: () => town.anchors.bridge[0] ?? town.anchors.quay[0], park: () => town.anchors.park[0],
  dinner: () => town.anchors.plaza[2] ?? town.anchors.plaza[0], gallery: () => town.anchors.boutique[0] ?? town.anchors.plaza[1], books: () => town.anchors.quay[town.anchors.quay.length >> 1],
};
function makeDateWorld() {
  let personId = null;
  return {
    weatherFor: (d) => weatherFor(d + 20, pool.seed ?? 0),
    async begin(person, activityId, activity, weather = 'sunny') {
      personId = person.id;
      dateActive = true;
      const spot = (DATE_SPOT[activityId]?.() ?? town.anchors.plaza[0]).clone();
      const far = town.waypoints.filter((w) => { const d = w.distanceTo(spot); return d > 22 && d < 55; });
      const start = (far.length ? far[Math.floor(Math.random() * far.length)] : town.anchors.plaza[0]).clone();
      const hint = document.createElement('div');
      hint.className = 'date-hud';
      hint.innerHTML = `<b>${activity.icon} Date with ${person.name.replace(/[<>&]/g, '')}</b><span>Walk to the glowing spot together: <b id="dh-dist"></b></span><small>WASD to walk · E at the spot to begin · K to skip the walk</small>`;
      await blackout(() => {
        town.hidePerson(person.id, true);
        if (town.zone !== 'street') town.enterZone('street');
        town.setWeather(weather);
        town.setTimeOfDay(0.58, true);
        town.player.pos.copy(start);
        const dx = spot.x - start.x, dz = spot.z - start.z;
        town.player.yaw = Math.atan2(dx, dz); town.yaw = town.player.yaw + Math.PI;
        town.spawnDateGuest(lookFor(person), start);
        town.setDateTarget(spot, `${activity.icon} ${activity.name}`);
        document.getElementById('ui').appendChild(hint);
        town.setMode('play');
      });
      const distEl = hint.querySelector('#dh-dist');
      const timer = setInterval(() => { distEl.textContent = Math.round(Math.hypot(spot.x - town.player.pos.x, spot.z - town.player.pos.z)) + ' m'; }, 250);
      await new Promise((resolve) => {
        const onKey = (e) => { if (e.key.toLowerCase() === 'k') { town.player.pos.set(spot.x - 2.2, 0, spot.z); resolve(); } };
        window.addEventListener('keydown', onKey);
        arriveDate = () => { window.removeEventListener('keydown', onKey); resolve(); };
        const stop = setInterval(() => { if (!document.body.contains(hint)) { clearInterval(stop); } }, 1000);
      });
      arriveDate = null;
      clearInterval(timer);
      hint.remove();
      town.clearDateTarget();
      const g = town.dateGuest;
      g.following = false;
      g.pos.set(town.player.pos.x + 1.3, 0, town.player.pos.z + 0.2);
      const av = town.enterChat('date-guest');
      return { player: av.player, match: av.match };
    },
    async end() {
      town.setMode('paused'); // leaves the chat
      await blackout(() => { town.removeDateGuest(); town.hidePerson(personId, false); town.setTimeOfDay(dayFraction(), true); town.setWeather(todaysWeather()); dateActive = false; });
    },
  };
}

/** Phase 2: dating. With no candidates passed, it's the prototype (random people with a spread of ratings). */
function startPhase2(candidates = null) {
  menu.show(false);
  hud.show(false);
  closePhone();
  town.setMode('paused');
  const real = !!candidates;
  const p2 = createPhase2({ candidates: candidates || seedCandidates({ people: pool.people, ratingOf: ratingFor, relOf: getRel }) });
  window.__rizz.p2 = p2; // debugging
  openDating({
    pool, player: avatar, p2, world: makeDateWorld(),
    onExit: async (a, data) => {
      if (a !== 'ending') return showMenu();
      const next = await playEnding({ town, player: avatar, pool, partners: data.partners, points: data.points, real });
      if (real) newRun(); // a full run is over: start fresh next time
      else town.setTimeOfDay(dayFraction(), true);
      if (next === 'again') { real ? enterTown() : startPhase2(); }
      else { showMenu(); if (next === 'history') openHistory(); }
    },
  });
}

// ---- dev tab: shortcuts for testing --------------------------------------------------------
function devStartGame() { // make sure the game is running (no tutorial, no wardrobe prompt)
  menu.show(false); hud.show(true); closePhone();
  if (town.mode === 'orbit') town.setMode('play');
  refreshHud();
}
function devEnding(which) {
  const top = [...pool.people].sort((a, b) => ratingFor(b) - ratingFor(a)).slice(0, which === 'god' ? 5 : 2);
  const partners = top.map((p) => ({ id: p.id, name: p.name, gender: p.gender, rating: ratingFor(p) }));
  menu.show(false); hud.show(false);
  playEnding({ town, player: avatar, pool, partners, points: which === 'god' ? 45 : 14, real: false }).then(() => { town.setTimeOfDay(dayFraction(), true); showMenu(); });
}
function devSetDay(n) {
  const d = getDay();
  d.num = n; d.clock = 0; d.crowd = [];
  saveDay(); warned.w30 = false; warned.w10 = false; pendingEnd = false; todayLog = []; todaySkills = {};
  populate(); town.setTimeOfDay(0, true); refreshHud();
  flash(`☀ Day ${n}`, 'win');
}
const devApi = {
  state: () => ({ freeze: devFreeze, weather: devWeather, tod: town.todTarget ?? 0 }),
  run(id, value) {
    if (id === 'tod') return town.setTimeOfDay(value, true);
    if (id === 'phase2') return startPhase2();
    if (id === 'endGod') return devEnding('god');
    if (id === 'endLocal') return devEnding('local');
    if (id === 'tutorial') { devStartGame(); return runTutorial(); }
    if (id === 'flashback') return devFlashback();
    if (id === 'club') {
      devStartGame();
      const r = getRun();
      if (r.points < PERFORMER_THRESHOLD) addPoints(PERFORMER_THRESHOLD - r.points); // test with everything unlocked: 300 points
      checkClub(); checkPerformers(); r.clubOpen = true;
      town.setClubOpen(true); town.setPerformersUnlocked(true, PERFORMER_THRESHOLD); refreshHud();
      return enterClub();
    }
    if (id === 'clubIntro') {
      devStartGame();
      if (town.zone === 'club') leaveClub(true);
      return playClubIntro({ town, onDone: () => refreshHud() });
    }
    if (id === 'pts50' || id === 'pts150' || id === 'pts300') {
      devStartGame(); addPoints(id === 'pts50' ? 50 : id === 'pts150' ? 150 : 300); refreshHud();
      if (checkClub()) { town.setClubOpen(true); toast('🎉 Le Club is open!', 3000); }
      if (checkPerformers()) { town.setPerformersUnlocked(true, PERFORMER_THRESHOLD); toast('🎭 Performers unlocked', 2400); }
      return toast(`⭐ Points: ${getRun().points}`, 1800);
    }
    if (id === 'conf100' || id === 'conf10') { devStartGame(); getRun().confidence = id === 'conf100' ? 100 : 10; addPoints(0); return refreshHud(); }
    if (id.startsWith('day')) { devStartGame(); return devSetDay(Number(id.slice(3))); }
    if (id === 'endDay') { devStartGame(); if (town.mode === 'play') endDay(); return; }
    if (id === 'freeze') { devFreeze = !devFreeze; return toast(devFreeze ? '⏸ Day timer paused' : '⏱ Day timer running', 1600); }
    if (id.startsWith('w:')) {
      const w = id.slice(2);
      devWeather = w === 'auto' ? null : w;
      populate(); town.setTimeOfDay(town.todTarget, true);
      return toast(`Weather: ${todaysWeather()}`, 1600);
    }
    if (id === 'wardrobe') {
      addWRizz(100); for (let i = 0; i < 30; i++) { completeChat(true); addEvent(); }
      const items = collectNewUnlocks();
      return items.length ? celebrateUnlocks(items, { onWardrobe: () => openWardrobe('menu') }) : toast('Everything is already unlocked', 1800);
    }
    if (id === 'charms') { earnCharm('halo'); earnCharm('bandage'); return toast('✨ Both charms unlocked (equip them in Charms)', 2600); }
    if (id === 'ball') {
      avatar = { ...avatar, accessories: [...(avatar.accessories || []).filter((a) => !['accessory_kopi', 'accessory_boba', 'accessory_kopiking', 'accessory_basketball'].includes(a)), 'accessory_basketball'] };
      town.setPlayerData(avatar);
      saveAvatar(avatar);
      return toast('🏀 Basketball equipped. Press B to dribble and F to shoot.', 3000);
    }
    if (id === 'reset') { if (confirm('Delete your avatar, people, texts, days and progress?')) { for (const k of Object.keys(localStorage)) if (k.startsWith('rizz.')) localStorage.removeItem(k); location.reload(); } }
  },
};

// ---- easter egg: an old scrunchie on the far riverbank at dusk. Picking it up plays the flashback ----------
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function pickUpKeepsake() { return runFlashback(); }

/**
 * The whole memory, start to finish:
 *  in:  the HUD slides away, a heartbeat, the scrunchie floats up as the camera pushes in on it, a warm white pulse,
 *       and the flashback opens as a circle growing out of the scrunchie;
 *  out: the camera dives into the tear until it fills the screen, which melts into the real world: right up against his
 *       face, the same tear still running. The scrunchie drops back to the ground, the camera pulls back out to the street
 *       as he lowers his head and the song fades, then the HUD slides in.
 */
async function runFlashback({ from = null } = {}) {
  if (flashbackBusy || flashbackActive()) return;
  flashbackBusy = true;
  primeSong(); // must happen now, while we're still handling the key press, or strict browsers block the song
  const P = town.player;
  closePhone();
  if (menu) menu.show(false);
  hud.setPrompt(null);
  document.body.classList.add('fb-intro');
  town.cineShowPlayer = true;
  town.liftKeepsake();
  sfx('heartbeat');
  town.pushIn(town.keepsakePos.clone().setY(1.2), 2.6, 1.5, 36);   // the camera moves in on the scrunchie as it floats up
  await wait(1350);
  const spot = town.screenPos(town.keepsakePos.clone().setY(1.5));
  const flash = document.createElement('div');
  flash.className = 'fb-flash';
  flash.style.setProperty('--fx', spot.x + 'px'); flash.style.setProperty('--fy', spot.y + 'px');
  document.getElementById('ui').appendChild(flash);
  setTimeout(() => flash.remove(), 1100);
  sfx('halo');
  await wait(200);
  await playFlashback({
    player: avatar, from, origin: spot,
    onOutro: () => { // the memory is about to melt away: the world underneath is set to match its last shot
      town.putBackKeepsake();
      P.avatar.setExpression('sad', 8); P.avatar.setPose('neutral');
      town.startTear();                                              // the same tear keeps running down his real face
      const hy = P.avatar.metrics.headY, fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
      const close = [P.pos.x + fx * 1.65, hy + 0.01, P.pos.z + fz * 1.65];   // right in front of his face, like the memory's last shot
      const cp = Math.cos(town.pitch), sp = Math.sin(town.pitch);
      town.startCinematic([
        { t: 0, pos: close, look: [P.pos.x, hy - 0.01, P.pos.z], fov: 32 },
        { t: 1.1, pos: close, look: [P.pos.x, hy - 0.01, P.pos.z], fov: 32 },
        { t: 4.3, pos: [P.pos.x + Math.sin(town.yaw) * cp * town.dist, Math.max(0.6, P.pos.y + 1.4 + sp * town.dist), P.pos.z + Math.cos(town.yaw) * cp * town.dist], look: [P.pos.x, 1.4, P.pos.z], fov: 55 },
      ]);
      setTimeout(() => P.avatar.setPose('down'), 1600);               // as the camera pulls back, he lowers his head
    },
  });
  await wait(3300);                                                  // the camera finishes pulling back from his face out to the street
  town.clearTear();
  P.avatar.setPose('neutral');
  town.stopCinematic();
  town.cineShowPlayer = false;
  town.setMode('play');
  document.body.classList.remove('fb-intro');                        // the HUD slides back in
  refreshHud();
  flashbackBusy = false;
}

/** Dev shortcut: stand next to the scrunchie at dusk and play the real pickup, so the whole transition shows. */
async function devFlashback() {
  primeSong(); // while we're still handling the click (see runFlashback)
  devStartGame();
  if (town.zone !== 'street') town.enterZone('street');
  const kp = town.keepsakePos, P = town.player;
  P.pos.set(kp.x + 1.15, 0, kp.z - 1.1);
  P.yaw = Math.atan2(-1.15, 1.1); town.yaw = Math.PI - P.yaw;
  town.keepsake.found = false; town.keepsake.lift = null;
  const d = getDay(); d.clock = Math.max(d.clock, 256);               // dusk, when the scrunchie is out
  town.setTimeOfDay(dayFraction(), true);
  town.setMode('play');
  town.snapCamera();
  refreshHud();
  await wait(900);                                                   // let the dusk street show for a moment first
  runFlashback();
}

// ---- the guided tutorial: walk up to a friendly person and approach them ---------------------
function pickTutorialPerson() {
  const P = town.player;
  const cands = town.npcs.filter((n) => n.kind === 'person' && n.zone === 'street' && !n.friend && n.mood === 'open' && getRel(n.id).lastDay !== getDay().num);
  const pickFrom = cands.length ? cands : town.npcs.filter((n) => n.kind === 'person' && n.zone === 'street' && !n.friend);
  const e = pickFrom.sort((a, b) => ratingFor(a.person) - ratingFor(b.person))[0]; // an easy, friendly person
  // stand them a few steps in front of you, where you can see them
  for (const dist of [8, 6, 10, 5]) for (const turn of [0, 0.6, -0.6, 1.2, -1.2]) {
    const a = P.yaw + turn;
    e.pos.set(P.pos.x + Math.sin(a) * dist, 0, P.pos.z + Math.cos(a) * dist);
    if (!town.blocked(e.pos.x, e.pos.z, 0.8)) { e.yaw = a + Math.PI; e.state = 'wait'; e.wait = 9999; e.moving = false; return e; }
  }
  return e;
}
function runTutorial() {
  closePhone();
  if (menu) menu.show(false);
  hud.show(true); refreshHud();
  if (town.zone !== 'street') town.enterZone('street');
  town.setMode('play');
  startGuidedTutorial({ town, pickGuide: pickTutorialPerson, onEnd: () => { refreshHud(); if (town.mode === 'play') town.setMode('play'); } });
}

town.onInteract = interact;
town.onNearby = (info) => {
  if (!info) return hud.setPrompt(null);
  if (info.type === 'keepsake') return hud.setPrompt('Pick it up 🎀');
  if (info.type === 'wardrobe') return hud.setPrompt('Open the Wardrobe (change your look) 👗');
  if (info.type === 'clubdoor') return hud.setPrompt(getRun().clubOpen ? 'Enter Le Club 🎉' : 'Le Club is closed to you for now');
  if (info.type === 'clubexit') return hud.setPrompt('Leave the club');
  if (info.type === 'locked') return hud.setPrompt('🔒 A performer (unlocks at ' + PERFORMER_THRESHOLD + ' points)');
  const p = pool.people.find((x) => x.id === info.id);
  if (!p) return hud.setPrompt(null);
  const met = getRel(p.id).met > 0;
  hud.setPrompt(`Approach ${p.name.replace(/[<>&]/g, '')}${met ? ' (you know each other)' : ''}`);
};

populate();
town.setClubOpen(getRun().clubOpen);
town.setTimeOfDay(dayFraction(), true);
refreshHud();
showMenu();

// Handy for debugging in the console: __rizz.town, __rizz.pool(), __rizz.rel(id), __rizz.run()
window.__rizz = { flashback: (from) => { devStartGame(); return runFlashback({ from }); }, devFlashback, town, avatar: () => avatar, pool: () => pool, rel: getRel, day: getDay, run: getRun, unlockClub: () => { getRun().points = CLUB_THRESHOLD; afterApproach(); }, enterClub };

// ?ending=god jumps straight to the ending with a top-rank result (handy while building); ?ending=local for a low one.
{
  const which = new URLSearchParams(location.search).get('ending');
  if (which) {
    const top = [...pool.people].sort((a, b) => ratingFor(b) - ratingFor(a)).slice(0, which === 'god' ? 5 : 2);
    const partners = top.map((p) => ({ id: p.id, name: p.name, gender: p.gender, rating: ratingFor(p) }));
    menu.show(false); hud.show(false);
    playEnding({ town, player: avatar, pool, partners, points: which === 'god' ? 45 : 14, real: false }).then(() => showMenu());
  }
}

// ?phase2 jumps straight into the dating prototype (handy while building).
if (new URLSearchParams(location.search).has('phase2')) startPhase2();
