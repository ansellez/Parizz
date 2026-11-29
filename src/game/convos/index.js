// Registry of personalities. To add one: create a file like barista.js and list it here.
import barista from './barista.js';
import artist from './artist.js';
import busker from './busker.js';
import bookseller from './bookseller.js';
import runner from './runner.js';
import baker from './baker.js';

export const ARCHETYPES = { barista, artist, busker, bookseller, runner, baker };
export const ARCHETYPE_IDS = Object.keys(ARCHETYPES);
