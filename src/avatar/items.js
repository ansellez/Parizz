// Index over src/data/items.json — the single source of truth for every cosmetic.
import data from '../data/items.json';

export const PALETTES = data.palettes;
export const LIST = data.items;
export const CATEGORIES = data.categories;
export const byId = Object.fromEntries(LIST.map((i) => [i.id, i]));
export const byCat = (cat) => LIST.filter((i) => i.category === cat);
export const item = (id) => (id ? byId[id] || null : null);

export const DEFAULT_PICK = {
  height: 'height_regular',
  build: 'build_regular',
  eyes: 'eyes_dot',
  brows: 'brows_straight',
  mouth: 'mouth_smile',
  hair: 'hair_sidepart',
  top: 'top_tee',
  bottom: 'bottom_jeans',
  shoes: 'shoes_sneakers',
  glasses: null,
};
