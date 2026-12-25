/**
 * sync.js
 * OPTIONAL, opt-in sync of favorites + progress statistics for users signed
 * in with Google. Never uploads location, settings or anything else.
 * Merge rules (pure, unit-tested) never lose data:
 *   favorites: union · stats per day: morning/evening OR, prayers/reps max · lifetime: max
 */
const MnarahSync = (() => {
  const MAX_HISTORY_DAYS = 400;

  function nonNegativeInteger(value) {
    return Number.isSafeInteger(value) && value >= 0 ? value : 0;
  }

  function mergeBackup(local, remote) {
    const l = local || {}, r = remote || {};
    const favorites = {};
    [l.favorites, r.favorites].forEach((stored) => {
      const values = stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
      Object.keys(values).forEach((key) => {
        if (values[key] && !['__proto__', 'prototype', 'constructor'].includes(key)) {
          Object.defineProperty(favorites, key, {
            value: true, enumerable: true, configurable: true, writable: true
          });
        }
      });
    });
    const history = {};
    const localHistory = l.stats && l.stats.history && typeof l.stats.history === 'object' ? l.stats.history : {};
    const remoteHistory = r.stats && r.stats.history && typeof r.stats.history === 'object' ? r.stats.history : {};
    const days = new Set([...Object.keys(localHistory), ...Object.keys(remoteHistory)]
      .filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day)));
    days.forEach((d) => {
      const a = localHistory[d] && typeof localHistory[d] === 'object' ? localHistory[d] : {};
      const b = remoteHistory[d] && typeof remoteHistory[d] === 'object' ? remoteHistory[d] : {};
      history[d] = {
        morning: !!(a.morning || b.morning), evening: !!(a.evening || b.evening),
        prayers: Math.max(nonNegativeInteger(a.prayers), nonNegativeInteger(b.prayers)),
        reps: Math.max(nonNegativeInteger(a.reps), nonNegativeInteger(b.reps)),
      };
    });
    const recentDays = Object.keys(history).sort().slice(-MAX_HISTORY_DAYS);
    const retainedHistory = Object.fromEntries(recentDays.map((day) => [day, history[day]]));
    const lifetimeReps = Math.max(
      nonNegativeInteger(l.stats && l.stats.lifetimeReps),
      nonNegativeInteger(r.stats && r.stats.lifetimeReps)
    );
    return { favorites, stats: { history: retainedHistory, lifetimeReps } };
  }

  const enabled = () => {
    const s = MnarahStorage.getSettings(); const u = MnarahStorage.getUser();
    return !!(s.sync && u && u.provider === 'google' && u.uid && navigator.onLine);
  };
  let db = null, busy = false, timer = null;

  async function getDb() {
    if (db) return db;
    await MnarahAuth.ensureFirebase();
    await MnarahAuth.loadScript('https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore-compat.js');
    db = window.firebase.firestore();
    return db;
  }

  async function syncNow() {
    if (busy || !enabled()) return false;
    busy = true;
    try {
      const user = MnarahStorage.getUser();
      const ref = (await getDb()).collection('users').doc(user.uid).collection('data').doc('backup');
      const snap = await ref.get();
      const local = { favorites: MnarahStorage.getFavorites(), stats: MnarahStorage.getStats() };
      const merged = mergeBackup(local, snap.exists ? snap.data() : null);
      MnarahStorage.set('favorites', merged.favorites);
      MnarahStorage.setStats(merged.stats);
      await ref.set({ ...merged, updatedAt: Date.now() });
      return true;
    } catch (e) {
      console.warn('sync failed', e && e.code);
      return false;
    } finally { busy = false; }
  }

  function start() {
    if (timer) return;
    syncNow();
    timer = setInterval(syncNow, 10 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') syncNow(); });
  }

  return { mergeBackup, syncNow, start };
})();
if (typeof module !== 'undefined') module.exports = MnarahSync;
