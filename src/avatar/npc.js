// Builds each person's look from the SAME item system as the player. Each personality leans toward a style,
// so what someone wears hints at who they are (a runner in shorts, a bookseller in a blazer, and so on).
import { byCat, PALETTES, byId } from './items.js';
import { defaultAvatar, setPick } from './state.js';
import { isUnlocked } from './unlocks.js';
import { mulberry32 } from '../game/rng.js';
import { ratingFor } from '../game/people.js';

const STYLE = {
  barista: {
    hair: { man: ['hair_twoblock', 'hair_sidepart', 'hair_curly'], woman: ['hair_bob', 'hair_ponytail', 'hair_buns'] },
    top: ['top_tee', 'top_buttonup', 'top_polo'],
    bottom: { man: ['bottom_jeans', 'bottom_cargo'], woman: ['bottom_jeans', 'bottom_skirt'] },
    shoes: ['shoes_sneakers', 'shoes_loafers'], glasses: 0.25,
    acc: ['accessory_kopi', 'accessory_earrings'],
    clothes: ['#2d3436', '#f5f5f5', '#6d4c41', '#e17055', '#4a90e2'],
  },
  artist: {
    hair: { man: ['hair_curtain', 'hair_mullet', 'hair_curly'], woman: ['hair_long', 'hair_curtain', 'hair_buns', 'hair_braids'] },
    top: ['top_hoodie', 'top_tee', 'top_buttonup'],
    bottom: { man: ['bottom_cargo', 'bottom_jeans'], woman: ['bottom_cargo', 'bottom_skirt', 'bottom_jeans'] },
    shoes: ['shoes_boots', 'shoes_sneakers'], glasses: 0.3,
    acc: ['accessory_tote', 'accessory_beanie', 'accessory_earrings'],
    clothes: ['#a29bfe', '#6d4c41', '#f6c1d9', '#00b894', '#636e72', '#fdcb6e'],
  },
  busker: {
    hair: { man: ['hair_curly', 'hair_mullet', 'hair_twoblock'], woman: ['hair_curly', 'hair_braids', 'hair_ponytail'] },
    top: ['top_jersey', 'top_tee', 'top_blazer'],
    bottom: { man: ['bottom_jeans', 'bottom_cargo'], woman: ['bottom_jeans', 'bottom_skirt'] },
    shoes: ['shoes_boots', 'shoes_sneakers'], glasses: 0.1,
    acc: ['accessory_cap', 'accessory_chain', 'accessory_earrings'],
    clothes: ['#e74c3c', '#fdcb6e', '#2d3436', '#6c5ce7', '#e17055'],
  },
  bookseller: {
    hair: { man: ['hair_sidepart', 'hair_curtain'], woman: ['hair_bob', 'hair_long', 'hair_sidepart'] },
    top: ['top_buttonup', 'top_blazer', 'top_polo'],
    bottom: { man: ['bottom_pleated', 'bottom_jeans'], woman: ['bottom_pleated', 'bottom_skirt'] },
    shoes: ['shoes_loafers', 'shoes_boots'], glasses: 0.65,
    acc: ['accessory_tote', 'accessory_chain'],
    clothes: ['#6d4c41', '#2d3436', '#cbb89d', '#3b5b92', '#636e72'],
  },
  runner: {
    hair: { man: ['hair_buzz', 'hair_twoblock'], woman: ['hair_ponytail', 'hair_buns'] },
    top: ['top_tee', 'top_jersey', 'top_crop'],
    bottom: { man: ['bottom_shorts'], woman: ['bottom_shorts'] },
    shoes: ['shoes_sneakers'], glasses: 0.05,
    acc: ['accessory_headphones', 'accessory_cap'],
    clothes: ['#2ecc71', '#4a90e2', '#ff7eb6', '#fdcb6e', '#e74c3c', '#00b894'],
  },
  baker: {
    hair: { man: ['hair_sidepart', 'hair_buzz'], woman: ['hair_ponytail', 'hair_bob'] },
    top: ['top_polo', 'top_tee', 'top_buttonup'],
    bottom: { man: ['bottom_jeans', 'bottom_pleated'], woman: ['bottom_jeans', 'bottom_pleated', 'bottom_skirt'] },
    shoes: ['shoes_sneakers', 'shoes_loafers'], glasses: 0.15,
    acc: ['accessory_bucket', 'accessory_beanie'],
    clothes: ['#f5f5f5', '#cbb89d', '#e0a040', '#6d4c41', '#f6c1d9'],
  },
};

const pick = (arr, r) => arr[Math.floor(r() * arr.length)];
const usable = (ids) => ids.filter((id) => byId[id] && isUnlocked(id));

function build(archId, gender, r) {
  const s = STYLE[archId];
  const a = defaultAvatar();
  setPick(a, pick(byCat('skin'), r));
  setPick(a, byId[pick(usable(s.hair[gender]), r)]);
  setPick(a, byId[pick(usable(s.top), r)]);
  setPick(a, byId[pick(usable(s.bottom[gender]), r)]);
  setPick(a, byId[pick(usable(s.shoes), r)]);
  for (const cat of ['eyes', 'brows', 'mouth']) setPick(a, pick(byCat(cat), r));
  setPick(a, byId['height_' + pick(['short', 'regular', 'regular', 'tall'], r)]);
  setPick(a, byId['build_' + pick(['slim', 'regular', 'regular', 'chunky'], r)]);
  if (r() < s.glasses) setPick(a, byId[pick(['glasses_round', 'glasses_square'], r)]);
  if (r() < 0.3) a.extras.push('extra_blush');
  if (r() < 0.2) a.extras.push('extra_freckles');
  a.colors.hair = pick(PALETTES.hair.slice(0, 9), r);
  a.colors.top = pick(s.clothes, r);
  a.colors.bottom = pick(['#3b5b92', '#2d3436', '#6d4c41', '#cbb89d', '#636e72', ...s.clothes.slice(0, 2)], r);
  a.colors.shoes = pick(['#f5f5f5', '#2d3436', '#6d4c41', '#3e2723'], r);
  const used = new Set();
  const want = [pick(usable(s.acc), r), ...(r() < 0.35 ? [pick(usable(s.acc), r)] : [])];
  for (const id of want) {
    const it = byId[id];
    if (!it || used.has(it.slot)) continue;
    used.add(it.slot);
    a.accessories.push(id);
    a.colors['acc_' + id] = it.color;
  }
  return a;
}

// Higher-rated people look a little sharper (a visual hint, never a scoring input).
function polish(a, rating, gender, r) {
  if (!a.accessories.includes('accessory_chain')) { a.accessories.push('accessory_chain'); a.colors['acc_accessory_chain'] = '#f2c14e'; }
  setPick(a, byId[pick(['top_blazer', 'top_buttonup'], r)]);
  a.colors.top = pick(['#111111', '#2d3436', '#f5f5f5', '#6d1b3a'], r);
  setPick(a, byId[gender === 'woman' && r() < 0.6 ? 'bottom_skirt' : 'bottom_pleated']);
  a.colors.bottom = pick(['#111111', '#2d3436', '#cbb89d'], r);
  setPick(a, byId[pick(['shoes_loafers', 'shoes_boots'], r)]);
  if (rating >= 9) setPick(a, byId.height_tall);
}

// Club regulars dress for the night: neon crop tops and short skirts, or dark tees, with boots and gold jewellery.
function clubStyle(a, gender, r) {
  const w = gender === 'woman';
  setPick(a, byId[w ? 'top_crop' : pick(['top_tee', 'top_jersey'], r)]);
  a.colors.top = pick(['#ff3ea5', '#2de2ff', '#8e5cff', '#ffd23e', '#ffffff', '#111111'], r);
  setPick(a, byId[w ? 'bottom_skirt' : 'bottom_jeans']);
  a.colors.bottom = pick(['#111111', '#2d1b4e', '#0f3c52'], r);
  setPick(a, byId[pick(['shoes_boots', 'shoes_sneakers'], r)]);
  a.colors.shoes = '#111111';
  for (const id of ['accessory_chain', ...(w ? ['accessory_earrings'] : [])]) {
    if (!a.accessories.includes(id)) a.accessories.push(id);
    a.colors['acc_' + id] = '#ffd23e';
  }
}

const cache = new Map();

/** Deterministic look for a person from the game's people pool. */
export function lookFor(person) {
  const key = person.id + ':' + person.seed;
  if (!cache.has(key)) {
    const r = mulberry32(person.seed);
    const a = build(person.archetype, person.gender, r);
    const rating = ratingFor(person);
    if (person.venue === 'stage') { const pl = performerLook(person.seed, person.gender); pl.name = person.name; pl.pronoun = person.gender === 'man' ? 'he' : 'she'; cache.set(key, pl); return pl; }
    if (person.venue === 'club') clubStyle(a, person.gender, r);
    else if (rating >= 7) polish(a, rating, person.gender, r);
    a.name = person.name;
    a.pronoun = person.gender === 'man' ? 'he' : 'she';
    cache.set(key, a);
  }
  return cache.get(key);
}

/** A background extra: anyone, no conversation. */
export function randomExtra(r) {
  const archId = pick(Object.keys(STYLE), r);
  return build(archId, r() < 0.5 ? 'man' : 'woman', r);
}


/** A club dancer: short, flirty clubwear in neon colours (crop tops, short skirts, boots). Stylised and non-explicit. */
export function clubwearLook(seed) {
  const r = mulberry32(seed);
  const woman = r() < 0.65;
  const a = defaultAvatar();
  setPick(a, pick(byCat('skin'), r));
  const hairs = woman ? ['hair_long', 'hair_ponytail', 'hair_buns', 'hair_braids', 'hair_curly', 'hair_bob'] : ['hair_twoblock', 'hair_curly', 'hair_mullet', 'hair_buzz'];
  setPick(a, byId[pick(usable(hairs), r)]);
  setPick(a, byId[woman ? 'top_crop' : pick(['top_jersey', 'top_tee'], r)]);
  setPick(a, byId[woman ? 'bottom_skirt' : 'bottom_jeans']);
  setPick(a, byId[pick(usable(['shoes_boots', 'shoes_sneakers']), r)]);
  setPick(a, byId['height_' + pick(['regular', 'tall'], r)]);
  setPick(a, byId['build_' + pick(['slim', 'regular'], r)]);
  for (const cat of ['eyes', 'brows', 'mouth']) setPick(a, pick(byCat(cat), r));
  a.colors.hair = pick(['#1b1210', '#7a4a2a', '#ff7eb6', '#74b9ff', '#a29bfe', '#d9a05b'], r);
  a.colors.top = pick(['#ff3ea5', '#2de2ff', '#8e5cff', '#ffd23e', '#ffffff'], r);
  a.colors.bottom = pick(['#111111', '#2d1b4e', '#ff3ea5', '#0f3c52'], r);
  a.colors.shoes = '#111111';
  for (const id of ['accessory_earrings', 'accessory_chain']) if (woman || id === 'accessory_chain') { a.accessories.push(id); a.colors['acc_' + id] = '#ffd23e'; }
  a.gender = woman ? 'woman' : 'man';
  return a;
}

export function djLook() {
  const a = defaultAvatar();
  setPick(a, byCat('skin')[4]);
  setPick(a, byId.hair_curly);
  setPick(a, byId.top_hoodie); a.colors.top = '#111111';
  setPick(a, byId.bottom_jeans); setPick(a, byId.shoes_sneakers);
  setPick(a, byId.glasses_sunglasses);
  a.accessories.push('accessory_headphones'); a.colors['acc_accessory_headphones'] = '#ff3ea5';
  a.name = 'DJ';
  return a;
}

/** A stage performer: a cabaret-style costume (sequin top, shorts, boots). Fully clothed, stylised and non-explicit. */
export function performerLook(seed, gender = null) {
  const r = mulberry32(seed);
  const woman = gender ? gender === 'woman' : r() < 0.7;
  r();
  const a = defaultAvatar();
  setPick(a, pick(byCat('skin'), r));
  const hairs = woman ? ['hair_long', 'hair_ponytail', 'hair_buns', 'hair_curly'] : ['hair_twoblock', 'hair_curly', 'hair_mullet'];
  setPick(a, byId[pick(usable(hairs), r)]);
  setPick(a, byId[woman ? 'top_crop' : 'top_blazer']);
  setPick(a, byId[woman ? 'bottom_shorts' : 'bottom_jeans']);
  setPick(a, byId.shoes_boots);
  setPick(a, byId['height_' + pick(['regular', 'tall'], r)]);
  setPick(a, byId['build_' + pick(['slim', 'regular'], r)]);
  for (const cat of ['eyes', 'brows', 'mouth']) setPick(a, pick(byCat(cat), r));
  a.colors.hair = pick(['#1b1210', '#ff7eb6', '#74b9ff', '#d9a05b', '#a29bfe'], r);
  a.colors.top = pick(['#d4af37', '#c0c0ff', '#ff3ea5', '#2de2ff'], r); // sequin gold, silver, neon
  a.colors.bottom = pick(['#d4af37', '#111111', '#4b1d6e'], r);
  a.colors.shoes = '#111111';
  a.accessories.push('accessory_earrings'); a.colors.acc_accessory_earrings = '#ffd23e';
  a.accessories.push('accessory_sparkle'); a.colors.acc_accessory_sparkle = pick(['#ffe27a', '#8ff0ff', '#ff9ee0', '#b6ff9e'], r); // a glittering aura
  a.gender = woman ? 'woman' : 'man';
  a.name = 'Performer';
  return a;
}

/** Ansel Lim, the hidden ending's guest: all white, long hair, sunglasses, a faint sparkle. Appearance never affects scoring. */
export function anselLook() {
  const a = defaultAvatar();
  setPick(a, byCat('skin')[2]);
  setPick(a, byId.hair_long);
  setPick(a, byId.top_hoodie); a.colors.top = '#ffffff';
  setPick(a, byId.bottom_jeans); a.colors.bottom = '#f3f0e6';
  setPick(a, byId.shoes_sneakers); a.colors.shoes = '#ffffff';
  setPick(a, byId.glasses_sunglasses);
  a.colors.hair = '#2a1b12';
  a.name = 'Ansel Lim';
  a.gender = 'man';
  return a;
}
