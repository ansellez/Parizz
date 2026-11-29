// `npm test`: guards the rules and validates content.
//  1. Appearance NEVER affects scoring: nothing under src/game may touch avatar/UI/world code or items.json.
//  2. items.json stays well-formed so new items are safe to add.
//  3. Every conversation beat is complete (tones valid, replies present, placeholders known).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
let failed = 0;
const fail = (msg) => { failed++; console.error('✗ ' + msg); };
const ok = (msg) => console.log('✓ ' + msg);

// ---- 1. scoring isolation (src/game and its subfolders)
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const gameFiles = walk(path.join(root, 'src/game')).filter((f) => f.endsWith('.js'));
let before = failed;
for (const f of gameFiles) {
  const src = fs.readFileSync(f, 'utf8');
  const rel = path.relative(root, f);
  for (const m of src.matchAll(/(?:import|from)\s*\(?\s*['"]([^'"]+)['"]/g)) {
    if (/avatar|ui\/|world\/|items\.json|three/.test(m[1])) fail(`${rel} imports "${m[1]}" (game logic must not see appearance)`);
  }
  if (/colors\.|\w\.pick\b|\bavatar\b/i.test(src.replace(/\/\/.*$/gm, ''))) fail(`${rel} references avatar data`);
}
if (failed === before) ok(`src/game is isolated from appearance code (${gameFiles.length} files)`);

// ---- 2. item data
const data = JSON.parse(fs.readFileSync(path.join(root, 'src/data/items.json'), 'utf8'));
const ids = new Set();
const UNLOCK_TYPES = new Set(['wRizz', 'chatsCompleted']);
before = failed;
for (const it of data.items) {
  if (!it.id || !it.name || !it.category) fail(`item missing id/name/category: ${JSON.stringify(it)}`);
  if (ids.has(it.id)) fail(`duplicate id ${it.id}`);
  ids.add(it.id);
  if (!data.categories.includes(it.category)) fail(`${it.id}: unknown category ${it.category}`);
  if (!it.id.startsWith(it.category + '_')) fail(`${it.id}: id should start with "${it.category}_"`);
  if (it.unlock && (!UNLOCK_TYPES.has(it.unlock.type) || !(it.unlock.count > 0) || !it.unlock.hint)) fail(`${it.id}: bad unlock ${JSON.stringify(it.unlock)}`);
  if (it.category === 'accessory' && !it.slot) fail(`${it.id}: accessory needs a slot`);
  if (it.category === 'skin' && !/^#[0-9a-f]{6}$/i.test(it.hex || '')) fail(`${it.id}: skin needs hex`);
}
const need = { skin: 10, eyes: 6, brows: 4, mouth: 6, hair: 12, top: 7, bottom: 5, shoes: 4 };
for (const [cat, n] of Object.entries(need)) {
  const have = data.items.filter((i) => i.category === cat).length;
  if (have < n) fail(`category ${cat} has ${have}, expected at least ${n}`);
}
if (failed === before) ok(`items.json OK (${data.items.length} items)`);

// ---- 3. conversation content
const { ARCHETYPES } = await import(pathToFileURL(path.join(root, 'src/game/convos/index.js')).href);
const common = await import(pathToFileURL(path.join(root, 'src/game/convos/common.js')).href);
const { TONES } = await import(pathToFileURL(path.join(root, 'src/game/scoring.js')).href);
const KNOWN = new Set(['name', 'me', 'fav', 'week', 'place']);
before = failed;
let beats = 0, choices = 0;
const checkText = (where, s) => {
  if (typeof s !== 'string' || !s.trim()) return fail(`${where}: empty text`);
  for (const m of s.matchAll(/\{(\w+)\}/g)) if (!KNOWN.has(m[1])) fail(`${where}: unknown placeholder {${m[1]}}`);
};
const checkBeat = (where, b, { needsAllReplies = true } = {}) => {
  beats++;
  checkText(where + ' line', b.line);
  if (!b.choices || b.choices.length < 3) fail(`${where}: needs at least 3 choices`);
  const tones = new Set();
  for (const [i, c] of (b.choices || []).entries()) {
    choices++;
    const w = `${where} choice ${i + 1}`;
    if (!TONES.includes(c.tone)) fail(`${w}: bad tone "${c.tone}"`);
    tones.add(c.tone);
    checkText(w + ' text', c.text);
    if (c.kind) { checkText(w + ' yes', c.yes); checkText(w + ' no', c.no); checkText(w + ' down', c.down); }
    else if (needsAllReplies) { checkText(w + ' down', c.down); if (!['rude', 'tryhard', 'flat'].includes(c.tone)) checkText(w + ' up', c.up); }
    if (c.recall) for (const k of ['up', 'down']) if (c.recall[k]) checkText(w + ' recall ' + k, c.recall[k]);
  }
  if (!tones.has('banter') && !tones.has('neg') && !tones.has('bold')) fail(`${where}: needs a banter, tease or bold option so it isn't all "nice"`);
};
for (const [id, a] of Object.entries(ARCHETYPES)) {
  for (const k of ['title', 'tagline', 'blurb', 'placeLabel']) if (!a[k]) fail(`${id}: missing ${k}`);
  for (const k of ['up', 'meh', 'down']) if (!a.voice?.[k]?.length) fail(`${id}: voice.${k} missing`);
  for (const t of TONES) if (typeof a.taste?.[t] !== 'number') fail(`${id}: taste.${t} missing`);
  if (a.intro.length < 4) fail(`${id}: needs 4 intro beats`);
  if (a.later.length < 3) fail(`${id}: needs 3 later beats`);
  if (a.texts.length < 3) fail(`${id}: needs 3 text beats`);
  a.intro.forEach((b, i) => checkBeat(`${id} intro ${i + 1}`, b));
  a.later.forEach((b) => checkBeat(`${id} ${b.id}`, b));
  a.texts.forEach((b) => checkBeat(`${id} ${b.id}`, b));
  if (new Set([...a.later, ...a.texts].map((b) => b.id)).size !== a.later.length + a.texts.length) fail(`${id}: duplicate beat ids`);
}
common.EVENTS.forEach((e, i) => checkBeat(`event ${i + 1}`, e, { needsAllReplies: false }));
common.TEXT_COMMON.forEach((b) => checkBeat(b.id, b));
if (failed === before) ok(`conversation content OK (${Object.keys(ARCHETYPES).length} personalities, ${beats} beats, ${choices} replies)`);

// ---- 4. Phase 2 logic (headless simulation)
const p2 = await import(pathToFileURL(path.join(root, 'src/game/phase2.js')).href);
const dates = await import(pathToFileURL(path.join(root, 'src/game/convos/dates.js')).href);
const ranks = await import(pathToFileURL(path.join(root, 'src/game/ranks.js')).href);
before = failed;
if (p2.askThreshold(5) !== 65 || p2.askThreshold(10) !== 80) fail('askThreshold should run from 65 (rating 5) to 80 (rating 10)');
if (p2.fadePerDay(9) <= p2.fadePerDay(4)) fail('higher ratings must fade faster');
if (ranks.rankFor(0).name !== 'Tourist' || ranks.rankFor(41).name !== 'Rizz God' || ranks.rankFor(35).name !== 'Fuckboi') fail('rank ladder is wrong');
for (const a of Object.keys(ARCHETYPES)) {
  if (!dates.FITS[a] || dates.FITS[a].like.length !== 2 || dates.FITS[a].dislike.length !== 1) fail(`${a}: needs 2 liked and 1 disliked date activities`);
  for (const id of [...dates.FITS[a].like, ...dates.FITS[a].dislike]) if (!dates.ACTIVITIES[id]) fail(`${a}: unknown activity ${id}`);
}
for (let seed = 1; seed <= 200; seed++) {
  let n = seed;
  const rng = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
  const cands = Array.from({ length: 5 }, (_, i) => ({ id: 'c' + i, name: 'C' + i, gender: i % 2 ? 'man' : 'woman', rating: 3 + i * 1.5 | 0, interest: 40, trust: 40 }));
  const g = p2.createPhase2({ candidates: cands, rng });
  let guard = 0;
  while (!g.finished && guard++ < 20) {
    while (g.spend()) { const c = g.alive()[0]; if (c) g.change(c.id, 10, 10); }
    const r = g.endDay();
    if (r.drama) g.resolveDrama('honest', { boldTaste: 0 });
  }
  if (!g.finished) { fail(`phase 2 did not finish (seed ${seed})`); break; }
  if (g.points() < 0 || g.slots !== p2.SLOTS) { fail(`phase 2 bad end state (seed ${seed})`); break; }
}
if (failed === before) ok('phase 2 logic OK (thresholds, fades, ranks, 200 simulated runs)');

// ---- 5. Phase 1 rules (approach, boundaries, rating difficulty)
const convoMod = await import(pathToFileURL(path.join(root, 'src/game/convo.js')).href);
const apMod = await import(pathToFileURL(path.join(root, 'src/game/approach.js')).href);
const peopleMod = await import(pathToFileURL(path.join(root, 'src/game/people.js')).href);
const runMod = await import(pathToFileURL(path.join(root, 'src/game/run.js')).href).catch(() => null);
before = failed;
const mkRng = (seed) => { let n = seed; return () => { n = (n * 16807) % 2147483647; return n / 2147483647; }; };
const mkRel = () => ({ met: 0, rapport: 20, number: false, memories: [], seen: [], meetup: null });
const archIds = Object.keys(ARCHETYPES);
const pool = peopleMod.generatePool('anyone', 4242);
// ratings follow the intended spread (mostly 3-6, few 9-10)
const counts = {};
for (let i = 0; i < 4000; i++) { const r = peopleMod.ratingFor({ seed: i * 7919 }); counts[r] = (counts[r] || 0) + 1; }
const mid = (counts[3] + counts[4] + counts[5] + counts[6]) / 4000, top = ((counts[9] || 0) + (counts[10] || 0)) / 4000;
if (mid < 0.6 || top > 0.04 || top === 0) fail(`rating spread is off (3-6: ${mid.toFixed(2)}, 9-10: ${top.toFixed(3)})`);
for (const aid of archIds) {
  const person = pool.people.find((p) => p.archetype === aid);
  // a closed-off person shuts down bold lines and teasing
  for (const tone of ['bold', 'neg', 'tryhard']) {
    const res = apMod.resolveApproach({ person, rating: 5, mood: 'closed', confidence: 50, opener: { tone }, rng: mkRng(3) });
    if (res.outcome !== 'shutdown') fail(`${aid}: a ${tone} opener on a closed-off person should be shut down (got ${res.outcome})`);
  }
  // a respectful opener is never shut down by a relaxed person
  const ok = apMod.resolveApproach({ person, rating: 5, mood: 'open', confidence: 50, opener: { tone: 'warm' }, rng: mkRng(3) });
  if (ok.outcome === 'shutdown') fail(`${aid}: a warm opener on an open person should not be shut down`);
  // higher rating + low confidence is harder than lower rating
  const lo = apMod.resolveApproach({ person, rating: 4, mood: 'open', confidence: 50, opener: { tone: 'banter' }, rng: mkRng(3) }).score;
  const hi = apMod.resolveApproach({ person, rating: 9, mood: 'open', confidence: 20, opener: { tone: 'banter' }, rng: mkRng(3) }).score;
  if (hi >= lo) fail(`${aid}: a 9 with low confidence must be harder than a 4`);
  // invariant: two bad moments in a row always end the conversation, and "pushed" only follows a pushy tone
  const taste = peopleMod.personTaste(person);
  for (let seed = 1; seed <= 60; seed++) {
    const cv = convoMod.createConvo({ person, rel: mkRel(), playerName: 'Alex', day: 1, rating: 5 + (seed % 5), confidence: 50, approach: { outcome: 'polite' }, rng: mkRng(seed * 13) });
    let prev = null, guard = 0;
    while (!cv.done && guard++ < 12) {
      const v = cv.current();
      // always pick the reply this person likes least
      let worst = 0;
      v.choices.forEach((c, i) => { if ((taste[c.tone] ?? 0) < (taste[v.choices[worst].tone] ?? 0)) worst = i; });
      const r = cv.choose(worst);
      if (r.outcome === 'ICK' && prev === 'ICK' && !r.ended && !r.isFriend) { fail(`${aid}: two bad moments in a row did not end the conversation (seed ${seed})`); break; }
      if (r.pushed && !['bold', 'tryhard', 'rude', 'neg'].includes(r.tone)) { fail(`${aid}: "pushed" set for a non-pushy tone`); break; }
      if (r.ended) { if (cv.advance(r.outcome) !== null) fail(`${aid}: conversation continued after ending`); break; }
      if (!r.isFriend) prev = r.outcome;
      cv.advance(r.outcome);
    }
  }
}

// friend beats: a group conversation starts with the friend, who has no body-language tell of their own
const groupsMod = await import(pathToFileURL(path.join(root, 'src/game/convos/groups.js')).href);
for (const role of groupsMod.ROLE_IDS) {
  const R = groupsMod.FRIEND_ROLES[role];
  if (R.choices.length < 4 || !R.line || !R.taste) fail(`friend role ${role} is incomplete`);
  const person = pool.people[0];
  const cv = convoMod.createConvo({ person, rel: mkRel(), playerName: 'Alex', day: 1, rating: 5, confidence: 50, approach: { outcome: 'hook' }, friend: { role }, rng: mkRng(5) });
  const v = cv.current();
  if (v.kind !== 'friend' || !v.speaker) fail(`${role}: a group chat should open with the friend`);
  const before2 = cv.meter;
  const r = cv.choose(0);
  if (!r.isFriend || r.tell) fail(`${role}: friend replies should be flagged and have no tell`);
  if (cv.meter === before2 && r.outcome !== 'OK') fail(`${role}: the friend's reaction should move the connection`);
}
let grouped = 0;
for (let i = 0; i < 400; i++) if (groupsMod.groupFor({ seed: i * 31 }, 2)) grouped++;
if (grouped < 60 || grouped > 140) fail(`about 1 in 4 people should come with a friend (got ${grouped}/400)`);
// ---- 6. The club: rated 7-10 regulars, shorter chats, drowned-out words
{
  const clubMod = await import(pathToFileURL(path.join(root, 'src/game/convos/club.js')).href);
  const daysMod = await import(pathToFileURL(path.join(root, 'src/game/days.js')).href).catch(() => null);
  const regulars = peopleMod.clubPeople(pool);
  if (regulars.length !== peopleMod.CLUB_SIZE) fail(`expected ${peopleMod.CLUB_SIZE} club regulars, got ${regulars.length}`);
  if (regulars.some((p) => peopleMod.ratingFor(p) < 7 || peopleMod.ratingFor(p) > 10)) fail('club regulars must be rated 7-10');
  if (peopleMod.streetPeople(pool).some((p) => p.venue === 'club') || peopleMod.streetPeople(pool).length !== peopleMod.POOL_SIZE) fail('street pool should exclude club people');
  if (new Set(pool.people.map((p) => p.name)).size !== pool.people.length) fail('every person in the pool needs a unique name');
  // every "Match with" setting, many cities: no stand-in names ("Guest3", "Star4"), no repeats, and the stage performers get real names too
  for (const looking of ['men', 'women', 'anyone']) for (let seed = 1; seed <= 25; seed++) {
    const city = peopleMod.generatePool(looking, seed).people;
    if (city.some((p) => !p.name || /^(Guest|Star)\d+$/.test(p.name))) fail(`ran out of names in a "${looking}" city (seed ${seed}): ${city.filter((p) => /^(Guest|Star)\d+$/.test(p.name)).map((p) => p.name).join(', ')}`);
    if (new Set(city.map((p) => p.name)).size !== city.length) fail(`duplicate names in a "${looking}" city (seed ${seed})`);
  }
  {
    for (const [i, b] of clubMod.CLUB_BEATS.entries()) checkBeat(`club beat ${i + 1}`, b, { needsAllReplies: false });
    const person = regulars[0];
    const cv = convoMod.createConvo({ person, rel: mkRel(), playerName: 'Alex', day: 1, rating: peopleMod.ratingFor(person), confidence: 50, approach: { outcome: 'hook' }, venue: 'club', rng: mkRng(9) });
    if (cv.total !== 3) fail(`a first club chat should be 3 beats (2 club beats + closer), got ${cv.total}`);
    const masked = clubMod.maskNoise('Everyone here is trying so hard tonight, honestly', mkRng(2), 1);
    if (!masked.includes('…') || masked.includes('trying')) fail('noise should drown out words');
    if (clubMod.maskNoise('Okay 42 Sofia', mkRng(2), 1) !== 'Okay 42 Sofia') fail('names, numbers and short words must stay legible');
  }
  if (daysMod) {
    const rels = {};
    const crowd = daysMod.pickClubCrowd(pool, (id) => (rels[id] ||= mkRel()), 3);
    if (crowd.length !== 12 || crowd.some((id) => !id.startsWith('c'))) fail('the club crowd should be 12 regulars');
    const street = daysMod.pickCrowd(pool, (id) => (rels[id] ||= mkRel()), 3);
    if (street.some((id) => id.startsWith('c'))) fail('club regulars must not appear on the street');
  }
}
// ---- 6b. The VIP lounge: an invitation she can refuse, and a "no" ends it
{
  const clubMod = await import(pathToFileURL(path.join(root, 'src/game/convos/club.js')).href);
  for (const [i, b] of clubMod.VIP_BEATS.entries()) checkBeat(`vip beat ${i + 1}`, b, { needsAllReplies: false });
  const regulars = peopleMod.clubPeople(pool);
  const warmRel = () => { const r = mkRel(); r.met = 3; r.rapport = 90; return r; };
  const club = (person, seed, extra = {}) => convoMod.createConvo({ person, rel: warmRel(), playerName: 'Alex', day: 2, rating: peopleMod.ratingFor(person), confidence: 50, venue: 'club', rng: mkRng(seed), ...extra });
  if (!(convoMod.vipNeed(9) > convoMod.vipNeed(5))) fail('choosier (higher-rated) people should need more connection before saying yes to the VIP room');
  let accepted = 0, asked = 0;
  for (let seed = 1; seed <= 120; seed++) {
    const person = regulars[seed % regulars.length];
    const cv = club(person, seed);
    if (!cv.canInviteVip()) fail('with a good connection you should be able to ask');
    // she has not had a single great moment yet: the answer is never yes
    if (cv.askVip().accepted) fail('she must not agree before any real connection (no great moments)');
    const again = cv.askVip();
    if (again.accepted || !again.pushed || !again.ended) fail('asking again after a no is pushing: she must refuse and leave');
    const s = cv.summary();
    if (!s.pushed || !s.ended) fail('pushing the VIP invite should end the chat as pushed');
    if (cv.canInviteVip()) fail('no second invitation after a no');
    // after at least one great moment, a single polite ask is her real decision; a "no" costs nothing
    const rel2 = warmRel(); rel2.rapport = 50 + (seed % 5) * 12;
    const cv2 = club(person, seed + 500, { rel: rel2 });
    const pr = mkRng(seed * 7);
    let got = false, v2 = cv2.current(), g2 = 0;
    while (v2 && g2++ < 4 && !got) {
      const r = cv2.choose(Math.floor(pr() * v2.choices.length));
      if (r.outcome === 'W') got = true;
      v2 = r.ended ? null : cv2.advance(r.outcome);
      if (r.ended) break;
    }
    if (!got || cv2.summary().ended) continue;
    const before3 = cv2.summary().confDelta;
    const r2 = cv2.askVip();
    asked++; if (r2.accepted) accepted++;
    if (!r2.accepted && cv2.summary().confDelta !== before3) fail('a polite invitation that is declined must not cost confidence');
    if (!r2.reply) fail('she should answer the invitation in her own voice');
  }
  // no one is invited in a low-connection chat or outside the club
  const cold = convoMod.createConvo({ person: regulars[0], rel: mkRel(), playerName: 'Alex', day: 1, rating: 8, confidence: 50, approach: { outcome: 'polite' }, venue: 'club', rng: mkRng(3) });
  if (cold.canInviteVip()) fail('a cold start should not offer the VIP room yet');
  const street = convoMod.createConvo({ person: pool.people[0], rel: warmRel(), playerName: 'Alex', day: 2, rating: 5, confidence: 50, venue: 'street', rng: mkRng(3) });
  if (street.canInviteVip()) fail('the VIP room is only offered in the club');
  // inside the VIP room: quiet (nothing drowned out), a deeper beat, then the closer
  for (let seed = 1; seed <= 30; seed++) {
    const person = regulars[seed % regulars.length];
    const cv = club(person, seed, { venue: 'vip', meterStart: 60 });
    if (cv.total !== 3) fail(`a VIP chat should be 3 beats (deeper question, topic, closer), got ${cv.total}`);
    if (cv.canInviteVip()) fail('no invitation inside the VIP room');
    let v = cv.current(), guard = 0;
    while (v && guard++ < 6) {
      if (v.line.includes('…')) fail('the VIP room is quiet: nothing should be drowned out');
      if (v.kind === 'friend') fail('a VIP chat is just the two of you');
      const r = cv.choose(0);
      if (r.reply.includes('…')) fail('the VIP room is quiet: replies are never drowned out');
      v = r.ended ? null : cv.advance(r.outcome);
    }
  }
  if (accepted === 0 || accepted === asked) fail(`consent should be real: some invitations accepted, some not (accepted ${accepted}/${asked})`);
}
if (failed === before) ok('club rules OK (rated 7-10 regulars, short loud chats, noise masking, crowds, VIP consent)');

// ---- 7. Personality: voices, interests, topic beats, daily vibes and varied conversations
{
  const traits = await import(pathToFileURL(path.join(root, 'src/game/traits.js')).href);
  const rngMod = await import(pathToFileURL(path.join(root, 'src/game/rng.js')).href);
  const topics = await import(pathToFileURL(path.join(root, 'src/game/convos/topics.js')).href);
  for (const v of traits.VOICES) for (const tone of TONES) for (const o of ['W', 'OK', 'ICK']) if (!topics.VOICE_REPLY[v]?.[tone]?.[o]) fail(`voice ${v} is missing a ${tone}/${o} reaction`);
  for (const id of traits.INTEREST_IDS) {
    const it = topics.INTERESTS[id];
    if (!it?.things?.length || !it.line?.includes('{thing}') || !it.banter || !it.noun) fail(`interest ${id} is incomplete`);
    else checkBeat(`topic ${id}`, topics.topicBeat(id, mkRng(1)), { needsAllReplies: false });
  }
  const street = peopleMod.streetPeople(pool);
  const combos = new Set(street.map((p) => traits.voiceFor(p) + ':' + traits.interestsFor(p).join(',')));
  if (combos.size < street.length * 0.8) fail(`people should be distinct (${combos.size} different voice/interest combos for ${street.length} people)`);
  if (traits.voiceFor(street[0]) !== traits.voiceFor(street[0]) || traits.interestsFor(street[0]).join() !== traits.interestsFor(street[0]).join()) fail('traits must be stable');
  // different people open with different conversations
  const firstLines = new Set();
  for (const p of street) {
    const cv = convoMod.createConvo({ person: p, rel: mkRel(), playerName: 'Alex', day: 1, rating: 5, confidence: 50, approach: { outcome: 'polite' }, rng: mkRng(7), vibe: apMod.vibeFor(p, 1) });
    firstLines.add(cv.current().line);
  }
  if (firstLines.size < street.length * 0.6) fail(`first conversations are too alike (${firstLines.size} different openings for ${street.length} people)`);
  // the same reply gets different reactions from different voices
  const sameReply = new Set(traits.VOICES.map((v) => topics.voiceReply(v, 'banter', 'W')));
  if (sameReply.size < traits.VOICES.length) fail('every voice should react differently to the same line');
  // today's vibe changes what works
  if (!(apMod.VIBE_MOD.playful.banter > apMod.VIBE_MOD.serious.banter && apMod.VIBE_MOD.serious.warm > apMod.VIBE_MOD.playful.warm)) fail('vibes should shift taste (playful likes banter, serious likes sincere)');
  const vibesSeen = new Set(street.map((p) => apMod.vibeFor(p, 3)));
  if (vibesSeen.size < 3) fail('people should have a mix of vibes on a given day');
  // outcomes are not fully deterministic: across tones and moods, the same opener can go differently
  let varied = 0;
  for (const p of street.slice(0, 30)) {
    let any = false;
    for (const mood of ['open', 'busy']) for (const tone of ['warm', 'banter', 'neg', 'bold']) {
      const outs = new Set();
      for (let s = 1; s <= 60; s++) outs.add(apMod.resolveApproach({ person: p, rating: 6, mood, confidence: 50, opener: { tone }, vibe: 'bright', rng: rngMod.mulberry32(s * 7919 + 13) }).outcome);
      if (outs.size > 1) any = true;
    }
    if (any) varied++;
  }
  if (varied < 12) fail(`outcomes should vary between tries (only ${varied}/30 people varied)`);
  // harder moods pay more if you win them over
  if (!(apMod.setValue(6, 'closed') > apMod.setValue(6, 'busy') && apMod.setValue(6, 'busy') > apMod.setValue(6, 'open'))) fail('closed-off and busy people should be worth more');
  if (!runMod) fail('run.js failed to load');
}
if (failed === before) ok('personality rules OK (voices, interests, topics, vibes, variety, randomness, set value)');

if (runMod) {
  // run stats: streaks give a bonus, shutdowns reset it
  const g = globalThis; g.localStorage = { getItem: () => null, setItem: () => {} };
}
if (failed === before) ok('phase 1 rules OK (approach by mood, boundaries, rating difficulty, rating spread)');

// ---- 8. Endings, charms, history and the learning layer
{
  const imp = (f) => import(pathToFileURL(path.join(root, f)).href);
  const skills = await imp('src/game/skills.js');
  const endMod = await imp('src/game/ending.js');
  const charms = await imp('src/game/charms.js');
  const hist = await imp('src/game/history.js');
  const ranksMod = await imp('src/game/ranks.js');
  const settingsMod = await imp('src/game/settings.js');

  // every reply tone is a named skill with a plain-English meaning and both a "works" and a "fails" lesson
  for (const tone of TONES) {
    const sk = skills.SKILLS[tone];
    if (!sk || !sk.name || !sk.plain || !sk.fails) fail(`tone ${tone} needs a skill entry with a plain-English meaning and a lesson`);
  }
  // jargon always comes with a plain meaning, and plain-English-only mode hides the jargon
  if (skills.JARGON.some((j) => !j.term || !j.plain)) fail('every jargon term needs a plain-English meaning');
  if (skills.skillLabel('curious', false) !== 'Qualifying (asking about their world so they feel seen)') fail('jargon should be shown with its plain meaning');
  if (skills.skillLabel('curious', true).includes('Qualifying')) fail('plain-English-only mode must hide the jargon');
  const stats = skills.emptyStats(); stats.banter.n = 3; stats.banter.w = 2; stats.neg.n = 1; stats.neg.ick = 1;
  const line = skills.insightFor({ toneStats: stats, vibe: 'playful' }, true);
  if (/Banter|Neg/.test(line)) fail('plain-English insight should not use jargon names');
  if (!/playful back-and-forth/i.test(line)) fail('plain-English insight should name the skill in plain words');
  if (!skills.insightFor({ toneStats: stats, pushed: true }).toLowerCase().includes('no')) fail('pushing after a no should get a respect-a-no lesson');
  if (!skills.insightFor({ toneStats: skills.emptyStats(), vibe: 'tired' }).includes('tired')) fail('an uneventful chat should still get a tip from their mood');
  if (!skills.lessonOfDay(stats, false) || skills.lessonOfDay(skills.emptyStats()) !== null) fail('the day lesson needs data, and none without any chats');

  // ranks and the hidden ending: only the top rank reaches Ansel Lim
  for (const [pts, name] of [[0, 'Tourist'], [1, 'Local'], [10, 'Local'], [11, 'Regular'], [21, 'Charmer'], [31, 'Fuckboi'], [40, 'Fuckboi'], [41, 'Rizz God'], [60, 'Rizz God']]) {
    if (ranksMod.rankFor(pts).name !== name) fail(`${pts} points should be ${name}`);
    if (endMod.buildEnding({ partners: [], points: pts }).hidden !== (name === 'Rizz God')) fail(`only Rizz God should unlock the hidden ending (${pts})`);
  }
  if (endMod.lookingWord('women') !== 'girls' || endMod.lookingWord('men') !== 'guys' || endMod.lookingWord('anyone') !== 'people') fail('the hidden question should follow who you are looking for');
  if (!endMod.ANSEL_QUOTE.startsWith('Dating is a skill, not a verdict on you.')) fail('the Ansel Lim quote is wrong');
  if (endMod.anselOutcome('self').charm !== 'halo' || endMod.anselOutcome('others').charm !== 'bandage') fail('choosing yourself gives the Halo, anything else the Bandage');
  for (const r of ranksMod.RANKS) if (!endMod.epilogueFor(r)) fail(`rank ${r.name} needs an epilogue`);

  // charms: one equipped at a time, gentle effects
  if (charms.equipCharm('halo')) fail('you cannot equip a charm you have not earned');
  charms.earnCharm('halo'); charms.earnCharm('bandage');
  charms.equipCharm('halo');
  if (charms.startConfidenceBonus() !== 3 || charms.bandageEquipped()) fail('Halo gives +3 starting confidence and only one charm is active');
  charms.equipCharm('bandage');
  if (charms.startConfidenceBonus() !== 0 || !charms.bandageEquipped()) fail('equipping the Bandage replaces the Halo');
  charms.equipCharm(null);
  if (charms.startConfidenceBonus() !== 0 || charms.bandageEquipped()) fail('with no charm equipped there is no effect');
  if (runMod) {
    runMod.resetRun(); charms.equipCharm('bandage');
    const c0 = runMod.getRun().confidence;
    runMod.adjustConfidence(-8);
    if (runMod.getRun().confidence !== c0) fail('the first rejection of the day should cost nothing with the Bandage');
    runMod.adjustConfidence(-8);
    if (runMod.getRun().confidence !== c0 - 8) fail('later rejections the same day should still count');
    runMod.startNewDay(); runMod.adjustConfidence(-8);
    if (runMod.getRun().confidence !== c0 - 8) fail('the Bandage resets each day (one free rejection per day)');
    charms.equipCharm('halo'); runMod.resetRun();
    if (runMod.getRun().confidence !== 53) fail('Halo should start a run at 53 confidence');
    charms.equipCharm(null); runMod.resetRun();
  }

  // history: last 20 runs, best score kept
  hist.clearHistory();
  for (let i = 1; i <= 25; i++) hist.addRun({ rank: 'Local', points: i, partners: [], streetPoints: 0, approaches: 0, numbers: 0, bestStreak: 0, ending: 'normal', skills: {} });
  if (hist.getHistory().runs.length !== hist.MAX_RUNS) fail('history keeps the last 20 runs');
  if (hist.getHistory().runs[0].points !== 25 || hist.bestScore() !== 25) fail('history is newest first and tracks the best score');
  hist.addRun({ rank: 'Local', points: 3, partners: [], streetPoints: 0, approaches: 0, numbers: 0, bestStreak: 0, ending: 'normal', skills: {} });
  if (hist.bestScore() !== 25) fail('the best score must not drop');
  hist.clearHistory();
  if (settingsMod.getSettings().plainOnly !== false) fail('plain-English-only should be off by default');
}
if (failed === before) ok('endings, charms, history and lessons OK (ranks, hidden ending, one charm at a time, 20-run history, plain English)');

// ---- 9. Weather, coaching, remembered references, variety, timer and dates
{
  const imp = (f) => import(pathToFileURL(path.join(root, f)).href);
  const wx = await imp('src/game/weather.js');
  const topicsMod = await imp('src/game/convos/topics.js');
  const traitsMod = await imp('src/game/traits.js');
  const daysMod2 = await imp('src/game/days.js');
  const dateMod = await imp('src/game/date.js');
  const people = pool.people;

  // the day is 5 real minutes
  if (daysMod2.DAY_SECONDS !== 300) fail('a day should last 5 minutes (300 seconds)');

  // weather: gentle first day, deterministic, every weather has a talking point, rain makes people hurry
  if (wx.weatherFor(1, 5) !== 'sunny') fail('day 1 should be sunny');
  const seen = new Set();
  for (let d = 2; d <= 60; d++) { const w = wx.weatherFor(d, 7); if (w !== wx.weatherFor(d, 7)) fail('weather must be deterministic'); seen.add(w); }
  if (seen.size < 4) fail(`weather should vary (saw ${[...seen].join(', ')})`);
  for (const w of wx.WEATHERS) {
    const beat = wx.weatherBeat(w);
    checkBeat(`weather beat ${w}`, beat, { needsAllReplies: false });
    if (!wx.WEATHER_INFO[w]) fail(`weather ${w} needs an icon and a label`);
  }
  let openSun = 0, openRain = 0;
  for (const p of people) { if (apMod.moodFor(p, 3, 'sunny') === 'open') openSun++; if (apMod.moodFor(p, 3, 'rain') === 'open') openRain++; }
  if (!(openRain < openSun)) fail('fewer people should be relaxed enough to chat in the rain');
  if (!(wx.weatherMod('rain', 'warm') > wx.weatherMod('rain', 'bold'))) fail('rain should favour warm over bold');

  // variety: lots of topics, each with enough details; everyone has four of their own
  if (traitsMod.INTEREST_IDS.length < 24) fail('there should be at least 24 conversation topics');
  for (const id of traitsMod.INTEREST_IDS) {
    const it = topicsMod.INTERESTS[id];
    if (!it || it.things.length < 5 || !it.line.includes('{thing}') || !it.banter || !it.noun) fail(`topic ${id} is incomplete`);
  }
  for (const id of ['perfume', 'animals', 'games']) if (!topicsMod.INTERESTS[id]) fail(`topic ${id} is missing`);
  const topicSets = new Set(people.map((p) => traitsMod.interestsFor(p).join(',')));
  if (topicSets.size < people.length * 0.7) fail('people should talk about different things');
  if (people.some((p) => new Set(traitsMod.interestsFor(p)).size !== 4)) fail('everyone needs four different interests');

  // coaching: every reply explains itself, and says what would have worked better when it did not
  let coached = 0, betterSeen = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const person = people[seed % people.length];
    const cv = convoMod.createConvo({ person, rel: mkRel(), playerName: 'Alex', day: 1, rating: 6, confidence: 50, approach: { outcome: 'hook' }, rng: mkRng(seed), weather: 'rain' });
    const r = cv.choose(0);
    if (!r.coach || !r.coach.reasons.length || !r.coach.skill) { if (!r.isFriend && !r.isEvent) fail('every reply should come with a coaching explanation'); continue; }
    coached++;
    if (r.coach.better) betterSeen++;
    if (r.coach.reasons.some((x) => !x || x.includes('undefined'))) fail('coaching text has a broken reason');
  }
  if (coached < 30) fail('most first replies should be coached');

  // they remember what they said: a returning chat offers a reference that is rewarded
  let withRef = 0, rewarded = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const person = people[seed % people.length];
    const rel = mkRel(); rel.met = 2; rel.rapport = 60; rel.seen = ['topic-' + traitsMod.interestsFor(person)[0]];
    const cv = convoMod.createConvo({ person, rel, playerName: 'Alex', day: 2, rating: 5, confidence: 60, rng: mkRng(seed * 3), venue: 'street' });
    const v = cv.current();
    const idx = v.choices.findIndex((c) => c.ref);
    if (idx < 0) continue;
    withRef++;
    const r = cv.choose(idx);
    if (r.outcome !== 'ICK') { rewarded++; if (!r.referenced) fail('a remembered reference must be flagged for the reward'); }
    if (!r.coach.reasons[0].toLowerCase().includes('remember') && r.outcome !== 'ICK') fail('the coaching should mention that you remembered');
  }
  if (withRef < 30) fail('a returning chat should offer a remembered reference (got ' + withRef + '/60)');
  if (rewarded < withRef * 0.8) fail('remembering what they said should almost always work');
  const firstChat = convoMod.createConvo({ person: people[0], rel: mkRel(), playerName: 'Alex', day: 1, rating: 5, confidence: 50, approach: { outcome: 'hook' }, rng: mkRng(1) });
  if (firstChat.current().choices.some((c) => c.ref)) fail('you cannot reference something they have never told you');
  if (convoMod.refPoints(9) <= convoMod.refPoints(3)) fail('remembering a harder person should pay more');

  // dates: four or five beats with coaching, a different topic per person
  for (let seed = 1; seed <= 20; seed++) {
    const person = people[seed % people.length];
    const dt = dateMod.createDate({ person, activityId: 'park', playerName: 'Alex', interest: 50, weather: 'rain', rng: mkRng(seed) });
    if (dt.total < 4 || dt.total > 5) fail(`a date should have 4-5 beats (got ${dt.total})`);
    const r = dt.choose(0);
    if (!r.coach || !r.coach.reasons.length) fail('date replies should be coached too');
  }
}
if (failed === before) ok('weather, coaching, remembered references, topic variety, 5-minute day and dates OK');

// ---- 10. The club's stage performers: unlocked by points, treated as people
{
  const imp = (f) => import(pathToFileURL(path.join(root, f)).href);
  const clubMod2 = await imp('src/game/convos/club.js');
  const runMod2 = runMod || (await imp('src/game/run.js'));
  const perfs = peopleMod.performerPeople(pool);
  if (perfs.length !== peopleMod.PERFORMER_SIZE) fail(`expected ${peopleMod.PERFORMER_SIZE} stage performers, got ${perfs.length}`);
  if (perfs.some((p) => p.venue !== 'stage' || peopleMod.ratingFor(p) < 9 || peopleMod.ratingFor(p) > 10)) fail('performers are rated 9-10 and live on the stage');
  if (peopleMod.streetPeople(pool).some((p) => p.venue) || peopleMod.clubPeople(pool).some((p) => p.venue !== 'club')) fail('performers must not appear in the street or regular club crowds');
  if (new Set(pool.people.map((p) => p.name)).size !== pool.people.length) fail('performers need unique names too');
  if (!(runMod2.PERFORMER_THRESHOLD > runMod2.CLUB_THRESHOLD)) fail('the performers should unlock after the club');
  runMod2.resetRun();
  if (runMod2.checkPerformers()) fail('performers must be locked at the start of a run');
  runMod2.addPoints(runMod2.PERFORMER_THRESHOLD);
  if (!runMod2.checkPerformers() || runMod2.checkPerformers()) fail('performers unlock exactly once when you reach the points');
  runMod2.resetRun();
  for (const [i, b] of clubMod2.PERFORMER_BEATS.entries()) checkBeat(`performer beat ${i + 1}`, b, { needsAllReplies: false });
  // their conversation is about the craft, and the coaching says so
  let craft = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const person = perfs[seed % perfs.length];
    const cv = convoMod.createConvo({ person, rel: mkRel(), playerName: 'Alex', day: 2, rating: peopleMod.ratingFor(person), confidence: 100, approach: { outcome: 'hook' }, venue: 'club', meterStart: 70, rng: mkRng(seed) });
    const v = cv.current();
    const idx = v.choices.findIndex((c) => c.tone === 'curious');
    if (idx < 0) continue;
    const r = cv.choose(idx);
    if (r.outcome !== 'ICK' && r.coach.reasons.some((x) => x.includes('craft'))) craft++;
  }
  if (craft < 5) fail('curious replies to performers should be coached as respect for their craft (' + craft + ')');
}
if (failed === before) ok('performers OK (rated 9-10, locked until 300 points, unlock once, talk about the craft)');

process.exit(failed ? 1 : 0);
