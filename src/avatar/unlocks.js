// Unlock rules live in items.json ("unlock": {type, count, hint}); this just evaluates them.
import { LIST, byId } from './items.js';
import { getProgress, markAnnounced } from '../game/progress.js';

const DEBUG_ALL = import.meta.env?.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('unlockAll');

export function isUnlocked(itemOrId, progress = getProgress()) {
  const it = typeof itemOrId === 'string' ? byId[itemOrId] : itemOrId;
  if (!it || !it.unlock || DEBUG_ALL) return true;
  const { type, count } = it.unlock;
  if (type === 'wRizz') return progress.wRizz >= count;
  if (type === 'chatsCompleted') return progress.chatsCompleted >= count;
  return false;
}

export function unlockHint(it) {
  return it.unlock ? it.unlock.hint : '';
}

/** Items that just became available and haven't been celebrated yet. Marks them announced. */
export function collectNewUnlocks() {
  const progress = getProgress();
  const fresh = LIST.filter((i) => i.unlock && isUnlocked(i, progress) && !progress.announced.includes(i.id));
  if (fresh.length && !DEBUG_ALL) markAnnounced(fresh.map((i) => i.id));
  return DEBUG_ALL ? [] : fresh;
}
