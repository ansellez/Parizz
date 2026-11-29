// Final score and rank. Points are the sum of each partner's rating, so one 9 beats several 3s.
// 'Ansel Lim' is a hidden ending that plays when you reach the top rank (see the ending scenes).
export const RANKS = [
  { min: 41, name: 'Rizz God', top: true },
  { min: 31, name: 'Fuckboi' },
  { min: 21, name: 'Charmer' },
  { min: 11, name: 'Regular' },
  { min: 1, name: 'Local' },
  { min: 0, name: 'Tourist' },
];

export const rankFor = (points) => RANKS.find((r) => points >= r.min);
