/**
 * sync.js
 * OPTIONAL, opt-in sync of favorites + progress statistics for users signed
 * in with Google. Never uploads location, settings or anything else.
 * Merge rules (pure, unit-tested) never lose data:
 *   favorites: union · stats per day: morning/evening OR, prayers/reps max · lifetime: max
 */
const MnarahSync = (() => {
  function mergeBackup(local, remote) {
    const l = local || {}, r = remote || {};
    const favorites = {};
    [l.favorites, r.favorites].forEach((f) => Object.keys(f || {}).forEach((k) => { if (f[k]) favorites[k] = true; }));
    const history = {};
    const days = new Set([...Object.keys((l.stats && l.stats.history) || {}), ...Object.keys((r.stats && r.stats.history) || {})]);
    days.forEach((d) => {
      const a = (l.stats && l.stats.history && l.stats.history[d]) || {};
      const b = (r.stats && r.stats.history && r.stats.history[d]) || {};
      history[d] = {
        morning: !!(a.morning || b.morning), evening: !!(a.evening || b.evening),
        prayers: Math.max(a.prayers || 0, b.prayers || 0), reps: Math.max(a.reps || 0, b.reps || 0),
      };
    });
    const lifetimeReps = Math.max((l.stats && l.stats.lifetimeReps) || 0, (r.stats && r.stats.lifetimeReps) || 0);
    return { favorites, stats: { history, lifetimeReps } };
  }

  const enabled = () => {
    const s = MnarahStorage.getSettings(); const u = MnarahStorage.getUser();
    return !!(s.sync && u && u.provider === 'google' && u.uid && navigator.onLine);
  };
  let db = null, busy = false, timer = null;

  async function getDb() {
    if (db) return db;
    await MnarahAuth.ensureFirebase();
    await MnarahAuth.loadScript('https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore-compat.js');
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
