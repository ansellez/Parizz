// Charms: small keepsakes you earn from endings. One charm can be equipped at a time, in its own slot.
// Charms are gentle boosts, never strong, and they never touch appearance scoring. Saved across runs.
const KEY = 'rizz.charms.v1';

export const CHARMS = {
  halo: {
    id: 'halo', name: 'Halo', icon: '😇',
    desc: 'You separated your ego from the skill. Start every run with +3 confidence.',
    earned: 'Earned by choosing yourself in the hidden ending.',
  },
  bandage: {
    id: 'bandage', name: 'Skill Issue Bandage', icon: '🩹',
    desc: 'The first rejection each day does not cost you any confidence.',
    earned: 'Earned by failing the hidden ending. Learn from it.',
  },
};

let state = (() => { try { return { owned: [], equipped: null, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { owned: [], equipped: null }; } })();
const listeners = new Set();
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ } listeners.forEach((f) => f(state)); };

export const getCharms = () => state;
export const onCharms = (f) => { listeners.add(f); return () => listeners.delete(f); };
export const ownsCharm = (id) => state.owned.includes(id);
export const equippedCharm = () => (state.equipped ? CHARMS[state.equipped] : null);

export function earnCharm(id) {
  if (!CHARMS[id]) return false;
  const isNew = !state.owned.includes(id);
  if (isNew) state.owned = [...state.owned, id];
  persist();
  return isNew;
}

/** Equip a charm (or null to take it off). Only one at a time. */
export function equipCharm(id) {
  if (id && !state.owned.includes(id)) return false;
  state.equipped = id || null;
  persist();
  return true;
}

/** Extra confidence at the start of a run. */
export const startConfidenceBonus = () => (state.equipped === 'halo' ? 3 : 0);
/** Does the equipped charm absorb the first rejection of the day? */
export const bandageEquipped = () => state.equipped === 'bandage';
