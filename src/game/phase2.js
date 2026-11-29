// Phase 2: dating. You juggle the people you got numbers from. Each has Interest and Trust that fade if you
// ignore them (faster for higher ratings). Turn dating candidates into partners; the more you juggle, the
// higher the risk of being found out. Final points = sum of your partners' ratings.
// Pure logic: no storage, no rendering, no appearance data.
import { mulberry32 } from './rng.js';

export const DAYS = 4;
export const SLOTS = 3;

const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));
export const partnerWord = (gender) => (gender === 'man' ? 'boyfriend' : 'girlfriend');
/** Interest and Trust both need to reach this before you can ask: 65 for an average person, up to 80 for a 10. */
export const askThreshold = (rating) => 65 + Math.max(0, rating - 5) * 3;
/** Daily fade when ignored: about 3 plus half the rating. */
export const fadePerDay = (rating) => 3 + rating / 2;

const TEXT_DELTA = { W: [8, 5], OK: [3, 3], ICK: [-10, -12] };

/**
 * candidates: [{ id, rating, gender, interest, trust }]
 * Pass `state` to resume a saved game.
 */
export function createPhase2({ candidates, rng = Math.random, state = null }) {
  const s = state || {
    day: 1, slots: SLOTS, finished: false, pendingDrama: null,
    candidates: candidates.map((c) => ({ ...c, status: 'dating', contacted: false, dates: 0, texts: 0, reason: '' })),
    history: [], // {day, text}
  };
  const find = (id) => s.candidates.find((c) => c.id === id);
  const log = (text) => s.history.push({ day: s.day, text });

  const api = {
    state: s,
    get day() { return s.day; },
    get slots() { return s.slots; },
    get finished() { return s.finished; },
    get pendingDrama() { return s.pendingDrama; },
    candidates: () => s.candidates,
    get: find,
    alive: () => s.candidates.filter((c) => c.status !== 'gone'),
    partners: () => s.candidates.filter((c) => c.status === 'partner'),
    points: () => s.candidates.filter((c) => c.status === 'partner').reduce((n, c) => n + c.rating, 0),
    canAsk: (c) => c.status === 'dating' && c.interest >= askThreshold(c.rating) && c.trust >= askThreshold(c.rating),

    /** Spend one action. Returns false if you're out for the day. */
    spend() {
      if (s.slots <= 0 || s.finished) return false;
      s.slots -= 1;
      return true;
    },

    /** Change Interest/Trust. Any contact counts for the day (it stops the fade). */
    change(id, dInterest, dTrust, { contact = true } = {}) {
      const c = find(id);
      c.interest = clamp(c.interest + dInterest);
      c.trust = clamp(c.trust + dTrust);
      if (contact) c.contacted = true;
      return c;
    },

    textResult(id, outcome) {
      const [i, t] = TEXT_DELTA[outcome];
      find(id).texts += 1;
      return api.change(id, i, t);
    },

    dateResult(id, dInterest, dTrust) {
      find(id).dates += 1;
      return api.change(id, dInterest, dTrust);
    },

    makePartner(id) {
      const c = find(id);
      c.status = 'partner'; c.contacted = true;
      log(`${c.name || c.id} became your ${partnerWord(c.gender)}`);
    },

    letGo(id, reason = 'you let them go') {
      const c = find(id);
      c.status = 'gone'; c.reason = reason;
      log(`${c.name || c.id}: ${reason}`);
    },

    /**
     * Finish the day: ignored people fade, some drift away, and being found out may happen.
     * Returns { fades: [{id, amount, gone}], drama: {id} | null, finished }
     */
    endDay() {
      const fades = [];
      for (const c of s.candidates) {
        if (c.status === 'gone') continue;
        if (!c.contacted) {
          const d = fadePerDay(c.rating) * (c.status === 'partner' ? 1.3 : 1);
          c.interest = clamp(c.interest - d);
          c.trust = clamp(c.trust - d * 0.5);
          let gone = false;
          if (c.status === 'partner' && c.interest < 20) { c.status = 'gone'; c.reason = 'felt neglected'; gone = true; }
          else if (c.status === 'dating' && c.interest <= 0) { c.status = 'gone'; c.reason = 'lost interest'; gone = true; }
          fades.push({ id: c.id, amount: Math.round(d), gone });
        }
        c.contacted = false;
      }
      // The more people you're seeing, the likelier someone finds out.
      let drama = null;
      const active = s.candidates.filter((c) => c.status === 'partner' || (c.status === 'dating' && c.interest >= 45));
      const last = s.day >= DAYS;
      if (!last && active.length >= 2 && rng() < Math.min(0.65, 0.14 * (active.length - 1))) {
        const victim = active[Math.floor(rng() * active.length)];
        const other = active.find((c) => c.id !== victim.id);
        drama = { id: victim.id, otherId: other.id };
        s.pendingDrama = drama;
      }
      s.day += 1;
      s.slots = SLOTS;
      if (s.day > DAYS) s.finished = true;
      return { fades, drama, finished: s.finished };
    },

    /**
     * She found out about someone else. choice: 'honest' | 'deny' | 'ownit' | 'letgo'.
     * boldTaste is how much she likes confidence. Returns { stays, key }.
     */
    resolveDrama(choice, { boldTaste = 0, roll = rng() } = {}) {
      const d = s.pendingDrama;
      s.pendingDrama = null;
      const c = find(d.id);
      const forgive = c.trust - (c.rating - 5) * 4; // higher-rated people forgive less
      let stays = false;
      if (choice === 'honest') { stays = forgive >= 45; if (stays) api.change(c.id, 0, -15, { contact: false }); }
      else if (choice === 'deny') { stays = roll < 0.35 - (c.rating - 5) * 0.03; if (stays) api.change(c.id, 0, -25, { contact: false }); }
      else if (choice === 'ownit') { stays = boldTaste >= 2 && c.interest >= 60; if (stays) api.change(c.id, 5, -10, { contact: false }); }
      if (!stays) api.letGo(c.id, 'found out about the others');
      return { stays, id: c.id };
    },

    summary() {
      return { points: api.points(), partners: api.partners().map((c) => ({ id: c.id, rating: c.rating, gender: c.gender })), history: s.history };
    },
  };
  return api;
}

/**
 * Pick Phase 2 candidates. Real rule: people you have a number for with rapport of 50 or more;
 * if fewer than 3 qualify, the top people you've spoken to fill in (a safety net, so Phase 2 is never empty).
 * `want` is the minimum to return; with no history at all, random people stand in (used for the prototype).
 */
export function seedCandidates({ people, ratingOf, relOf, rng = Math.random, want = 5 }) {
  const known = people.map((p) => ({ p, rel: relOf(p.id) }));
  let chosen = known.filter((k) => k.rel.number && k.rel.rapport >= 50).map((k) => k.p);
  if (chosen.length < 3) {
    const spoken = known.filter((k) => k.rel.met > 0 && !chosen.includes(k.p)).sort((a, b) => b.rel.rapport - a.rel.rapport).map((k) => k.p);
    for (const p of spoken) { if (chosen.length >= 3) break; chosen.push(p); }
  }
  if (chosen.length < want) { // prototype: no history yet, so seed a spread of ratings
    const r = mulberry32((Math.random() * 1e9) | 0);
    const rest = people.filter((p) => !chosen.includes(p)).sort(() => r() - 0.5);
    const spread = [rest.find((p) => ratingOf(p) >= 7)].filter(Boolean);
    for (const p of [...spread, ...rest]) { if (chosen.length >= want) break; if (!chosen.includes(p)) chosen.push(p); }
  }
  return chosen.map((p) => {
    const rel = relOf(p.id);
    const base = rel.met > 0 ? rel.rapport : 35 + Math.floor(rng() * 15);
    return {
      id: p.id, name: p.name, gender: p.gender, rating: ratingOf(p),
      interest: clamp(base * 0.9 + rng() * 10), trust: clamp(base * 0.85 + rng() * 10),
    };
  });
}
