// Avatar data model, persistence (localStorage), save slots and randomise.
import { LIST, byId, byCat, PALETTES, DEFAULT_PICK, item } from './items.js';
import { isUnlocked } from './unlocks.js';

const KEY = 'rizz.avatar.v1';
const SLOTS_KEY = 'rizz.slots.v1';
export const SLOT_COUNT = 3;
export const NAME_MAX = 12;

export const DEFAULT_COLORS = {
  skin: '#E4B084', hair: '#2b1b12', top: '#4a90e2', bottom: '#3b5b92', shoes: '#f5f5f5', glasses: '#2b2b2b',
};

export function defaultAvatar() {
  return {
    name: 'Alex',
    pronoun: 'they', // he | she | they
    lookingFor: 'anyone', // men | women | anyone
    pick: { ...DEFAULT_PICK },
    extras: [],
    accessories: [], // item ids
    colors: { ...DEFAULT_COLORS },
  };
}

const HEX = /^#[0-9a-f]{6}$/i;
const clone = (o) => JSON.parse(JSON.stringify(o));
export const cloneAvatar = clone;

/** Make any stored/unknown data safe: known ids only, unlocked only, valid colours. */
export function sanitize(raw) {
  const base = defaultAvatar();
  const a = { ...base, ...(raw || {}) };
  a.name = String(a.name || 'Alex').trim().slice(0, NAME_MAX) || 'Alex';
  if (!['he', 'she', 'they'].includes(a.pronoun)) a.pronoun = 'they';
  if (!['men', 'women', 'anyone'].includes(a.lookingFor)) a.lookingFor = 'anyone';

  a.pick = { ...base.pick, ...(raw?.pick || {}) };
  for (const [slot, id] of Object.entries(a.pick)) {
    const it = item(id);
    const okCat = it && (slot === 'glasses' ? it.category === 'glasses' : it.category === slot);
    if (!okCat || !isUnlocked(it)) a.pick[slot] = slot === 'glasses' ? null : base.pick[slot];
  }
  a.extras = (Array.isArray(a.extras) ? a.extras : []).filter((id) => item(id)?.category === 'extra');
  const seenSlots = new Set();
  a.accessories = (Array.isArray(a.accessories) ? a.accessories : []).filter((id) => {
    const it = item(id);
    if (!it || it.category !== 'accessory' || !isUnlocked(it) || seenSlots.has(it.slot)) return false;
    seenSlots.add(it.slot);
    return true;
  });
  a.colors = { ...base.colors, ...(raw?.colors || {}) };
  for (const [k, v] of Object.entries(a.colors)) if (!HEX.test(v)) a.colors[k] = base.colors[k] || '#888888';
  return a;
}

export const hasSavedAvatar = () => !!localStorage.getItem(KEY);
export function loadAvatar() {
  try { return sanitize(JSON.parse(localStorage.getItem(KEY))); } catch { return defaultAvatar(); }
}
export function saveAvatar(a) {
  try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* ignore */ }
}

// ---- Save slots ----
export function loadSlots() {
  try {
    const arr = JSON.parse(localStorage.getItem(SLOTS_KEY) || '[]');
    return Array.from({ length: SLOT_COUNT }, (_, i) => (arr[i] ? sanitize(arr[i]) : null));
  } catch {
    return Array(SLOT_COUNT).fill(null);
  }
}
export function saveSlot(i, a) {
  const slots = loadSlots();
  slots[i] = clone(a);
  try { localStorage.setItem(SLOTS_KEY, JSON.stringify(slots)); } catch { /* ignore */ }
  return slots;
}

// ---- Item application helpers ----
export function setPick(a, it) {
  if (it.category === 'glasses') {
    a.pick.glasses = it.id;
    a.colors.glasses = it.color || a.colors.glasses;
  } else a.pick[it.category] = it.id;
  if (it.category === 'skin') a.colors.skin = it.hex;
}

export function toggleAccessory(a, it) {
  const has = a.accessories.includes(it.id);
  a.accessories = a.accessories.filter((id) => id !== it.id && byId[id].slot !== it.slot);
  if (!has) {
    a.accessories.push(it.id);
    a.colors['acc_' + it.id] ??= it.color;
  }
}

export function toggleExtra(a, it) {
  a.extras = a.extras.includes(it.id) ? a.extras.filter((id) => id !== it.id) : [...a.extras, it.id];
}

export const accessoryColor = (a, it) => a.colors['acc_' + it.id] || it.color;

// ---- Randomise (never touches name / pronoun / matching preference) ----
const pickOne = (arr, rng) => arr[Math.floor(rng() * arr.length)];

export function randomLook(rng = Math.random, { includeLocked = false } = {}) {
  const ok = (cat) => byCat(cat).filter((i) => includeLocked || isUnlocked(i));
  const a = defaultAvatar();
  for (const cat of ['height', 'build', 'eyes', 'brows', 'mouth', 'hair', 'top', 'bottom', 'shoes']) {
    setPick(a, pickOne(ok(cat), rng));
  }
  setPick(a, pickOne(byCat('skin'), rng));
  if (rng() < 0.3) setPick(a, pickOne(ok('glasses'), rng));
  a.extras = ok('extra').filter(() => rng() < 0.25).map((i) => i.id);
  a.colors.hair = pickOne(PALETTES.hair, rng);
  a.colors.top = pickOne(PALETTES.clothes, rng);
  a.colors.bottom = pickOne(PALETTES.clothes, rng);
  a.colors.shoes = pickOne(PALETTES.clothes, rng);
  const accs = ok('accessory');
  const used = new Set();
  const count = Math.floor(rng() * 3);
  for (let i = 0; i < count; i++) {
    const it = pickOne(accs, rng);
    if (used.has(it.slot)) continue;
    used.add(it.slot);
    a.accessories.push(it.id);
    a.colors['acc_' + it.id] = rng() < 0.5 ? it.color : pickOne(PALETTES.clothes, rng);
  }
  return a;
}

/** Keep identity fields from `keep` while taking everything visual from `look`. */
export function mergeLook(keep, look) {
  return { ...look, name: keep.name, pronoun: keep.pronoun, lookingFor: keep.lookingFor };
}

export { LIST };
