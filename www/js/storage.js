/**
 * storage.js
 * Thin wrapper around localStorage. Namespaced, JSON-safe, and holds
 * the reset rules described in the spec:
 *   - morning progress resets at the next Fajr
 *   - evening progress resets at the next evening start
 *   - after-prayer progress resets after every prayer
 * Pure functions only — no DOM here — so this module ports directly
 * to a Flutter/Dart data layer later.
 */
const MnarahStorage = (() => {
  const NS = 'mnarah:';

  function get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(NS + key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function set(key, value) {
    try {
      localStorage.setItem(NS + key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.warn('MnarahStorage.set failed', e);
      return false;
    }
  }

  function remove(key) {
    try {
      localStorage.removeItem(NS + key);
      return true;
    } catch (e) {
      console.warn('MnarahStorage.remove failed', e);
      return false;
    }
  }

  function todayStr(d = new Date()) {
    // Progress is tied to the user's local prayer day, not UTC midnight.
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /* ---------- Progress (per dhikr counts) ---------- */
  function getProgress() {
    const defaults = {
      morning: { date: null, counts: {}, completed: {} },
      evening: { date: null, counts: {}, completed: {} },
      afterPrayer: { prayer: null, counts: {}, completed: {} }
    };
    const saved = get('progress', null);
    const progress = saved && typeof saved === 'object' ? saved : {};
    let repaired = !saved || typeof saved !== 'object';

    // Older versions (or manually cleared localStorage) may leave progress
    // null or omit a bucket. Repair it once so rendering never crashes.
    Object.keys(defaults).forEach((period) => {
      const fallback = defaults[period];
      const bucket = progress[period];
      if (!bucket || typeof bucket !== 'object') {
        progress[period] = { ...fallback, counts: {}, completed: {} };
        repaired = true;
        return;
      }
      if (!bucket.counts || typeof bucket.counts !== 'object') {
        bucket.counts = {};
        repaired = true;
      }
      if (!bucket.completed || typeof bucket.completed !== 'object') {
        bucket.completed = {};
        repaired = true;
      }
      const key = period === 'afterPrayer' ? 'prayer' : 'date';
      if (!(key in bucket)) {
        bucket[key] = fallback[key];
        repaired = true;
      }
    });

    if (repaired) set('progress', progress);
    return progress;
  }

  function setProgress(progress) {
    set('progress', progress);
  }

  function ensureFreshPeriod(period, key) {
    const progress = getProgress();
    const bucket = progress[period];
    const currentKey = period === 'afterPrayer' ? bucket.prayer : bucket.date;
    if (currentKey !== key) {
      progress[period] = period === 'afterPrayer'
        ? { prayer: key, counts: {}, completed: {} }
        : { date: key, counts: {}, completed: {} };
      setProgress(progress);
    }
    return progress[period];
  }

  function bumpCount(period, dhikrId, target) {
    const progress = getProgress();
    const bucket = progress[period];
    const current = bucket.counts[dhikrId] || 0;
    const next = Math.min(current + 1, target);
    const didIncrement = next > current;
    bucket.counts[dhikrId] = next;
    const justCompleted = next >= target && !bucket.completed[dhikrId];
    if (next >= target) bucket.completed[dhikrId] = true;
    setProgress(progress);
    return { count: next, completed: next >= target, justCompleted, didIncrement };
  }

  function getCount(period, dhikrId) {
    const progress = getProgress();
    return progress[period].counts[dhikrId] || 0;
  }

  function isCompleted(period, dhikrId) {
    const progress = getProgress();
    return !!progress[period].completed[dhikrId];
  }

  /* ---------- Favorites ---------- */
  function getFavorites() {
    const stored = get('favorites', {});
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return {};
    const favorites = {};
    Object.keys(stored).forEach((key) => {
      if (key === '__proto__' || key === 'prototype' || key === 'constructor') return;
      if (stored[key] === true || stored[key] === false) {
        Object.defineProperty(favorites, key, {
          value: stored[key], enumerable: true, configurable: true, writable: true
        });
      }
    });
    return favorites;
  }
  function toggleFavorite(dhikrId) {
    const favs = getFavorites();
    favs[dhikrId] = !favs[dhikrId];
    set('favorites', favs);
    return favs[dhikrId];
  }
  function isFavorite(dhikrId) {
    return !!getFavorites()[dhikrId];
  }

  /* ---------- Stats ---------- */
  function trimStatsHistory(history) {
    if (!history || typeof history !== 'object' || Array.isArray(history)) return {};
    const validDays = Object.keys(history)
      .filter((key) => /^\d{4}-\d{2}-\d{2}$/.test(key))
      .sort();
    Object.keys(history).forEach((key) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) delete history[key];
    });
    validDays.slice(0, Math.max(0, validDays.length - MAX_HISTORY_DAYS))
      .forEach((key) => delete history[key]);
    return history;
  }

  function getStats() {
    const defaults = { history: {}, lifetimeReps: 0 };
    const stats = get('stats', defaults);
    if (!stats || typeof stats !== 'object' || Array.isArray(stats)) return defaults;
    return {
      history: stats.history && typeof stats.history === 'object' && !Array.isArray(stats.history)
        ? stats.history
        : {},
      lifetimeReps: Number.isSafeInteger(stats.lifetimeReps) && stats.lifetimeReps >= 0
        ? stats.lifetimeReps
        : 0
    };
  }
  function setStats(stats) {
    const safeStats = stats && typeof stats === 'object' ? stats : {};
    set('stats', {
      history: trimStatsHistory(safeStats.history),
      lifetimeReps: Number.isSafeInteger(safeStats.lifetimeReps) && safeStats.lifetimeReps >= 0
        ? safeStats.lifetimeReps
        : 0
    });
  }
  function recordRep() {
    const stats = getStats();
    const day = todayStr();
    if (!stats.history[day]) stats.history[day] = { morning: false, evening: false, prayers: 0, reps: 0 };
    stats.history[day].reps += 1;
    stats.lifetimeReps += 1;
    setStats(stats);
  }
  function recordPeriodComplete(period) {
    const stats = getStats();
    const day = todayStr();
    if (!stats.history[day]) stats.history[day] = { morning: false, evening: false, prayers: 0, reps: 0 };
    if (period === 'morning') stats.history[day].morning = true;
    if (period === 'evening') stats.history[day].evening = true;
    if (period === 'afterPrayer') stats.history[day].prayers += 1;
    setStats(stats);
  }

  function getStreak() {
    const stats = getStats();
    let streak = 0;
    let d = new Date();
    while (true) {
      const key = todayStr(d);
      const day = stats.history[key];
      const didSomething = day && (day.morning || day.evening || day.prayers > 0);
      if (!didSomething) {
        if (key === todayStr()) { d.setDate(d.getDate() - 1); continue; }
        break;
      }
      streak++;
      d.setDate(d.getDate() - 1);
    }
    return streak;
  }

  /* ---------- Settings ---------- */
  const DEFAULT_SETTINGS = {
    theme: 'system',
    lang: 'ar',
    arabicFont: 'amiri',
    textSize: 'medium',
    cardSize: 'medium',
    animationSpeed: 'normal',
    reducedMotion: false,
    notifications: { morning: false, evening: false, prayer: false, custom: [] },
    adhan: {
      enabled: false,
      volume: 0.7,
      prayers: { Fajr: true, Dhuhr: true, Asr: true, Maghrib: true, Isha: true },
      customUrl: null
    },
    locationEnabled: false,
    calculationMethod: 'auto',
    city: null,
    prayerAdjust: {},
    sync: false,
    highContrast: false
  };
  function getSettings() {
    const saved = get('settings', {});
    const settings = saved && typeof saved === 'object' ? saved : {};
    // Older versions stored an AlAdhan API number here; it no longer applies.
    if (typeof settings.calculationMethod === 'number') settings.calculationMethod = 'auto';
    return {
      ...DEFAULT_SETTINGS,
      ...settings,
      notifications: { ...DEFAULT_SETTINGS.notifications, ...(settings.notifications || {}) },
      adhan: {
        ...DEFAULT_SETTINGS.adhan,
        ...(settings.adhan || {}),
        prayers: { ...DEFAULT_SETTINGS.adhan.prayers, ...(settings.adhan?.prayers || {}) }
      }
    };
  }
  function setSettings(patch) {
    const merged = { ...getSettings(), ...patch };
    set('settings', merged);
    return merged;
  }

  /* ---------- User session ---------- */
  // shape: { provider: 'google'|'facebook'|'guest', name, email, avatar, loginAt }
  function getUser() {
    return get('user', null);
  }
  function setUser(user) {
    set('user', user);
  }
  function clearUser() {
    remove('user');
  }

  /* ---------- Location cache ---------- */
  function getLocation() { return get('location', null); }
  function setLocation(loc) { set('location', loc); }

  /* ---------- Prayer times cache ---------- */
  function getPrayerTimesCache() { return get('prayerTimes', null); }
  function setPrayerTimesCache(data) { set('prayerTimes', data); }

  /* ---------- Adhan audio cache ---------- */
  function getAdhanAudio() {
    try {
      const data = localStorage.getItem(NS + 'adhan_audio');
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  }

  function setAdhanAudio(audioData) {
    try {
      localStorage.setItem(NS + 'adhan_audio', JSON.stringify(audioData));
      return true;
    } catch (e) {
      console.error('Failed to cache Adhan audio:', e);
      return false;
    }
  }

  function clearAdhanAudio() {
    try {
      localStorage.removeItem(NS + 'adhan_audio');
      return true;
    } catch (e) {
      console.error('Failed to clear Adhan audio cache:', e);
      return false;
    }
  }

  /* ---------- Adhan history (to prevent duplicate plays) ---------- */
  function getAdhanHistory() {
    const history = get('adhanHistory', {});
    return history && typeof history === 'object' ? history : {};
  }

  function setAdhanHistory(history) {
    set('adhanHistory', history);
  }

  function markAdhanPlayed(prayerName, date) {
    const history = getAdhanHistory();
    if (!history[date]) history[date] = {};
    history[date][prayerName] = true;
    setAdhanHistory(history);
    return history;
  }

  function isAdhanPlayedToday(prayerName) {
    const history = getAdhanHistory();
    const today = todayStr();
    return !!(history[today] && history[today][prayerName]);
  }

  function clearAdhanHistory() {
    remove('adhanHistory');
  }

  /* ---------- Notification preferences (additional) ---------- */
  function getNotificationSettings() {
    const settings = getSettings();
    return settings.notifications || { morning: false, evening: false, prayer: false, custom: [] };
  }

  function setNotificationSettings(notifSettings) {
    const settings = getSettings();
    settings.notifications = { ...settings.notifications, ...notifSettings };
    setSettings(settings);
    return settings.notifications;
  }

  /* ---------- Utility: Clear all data (for testing/reset) ---------- */
  function clearAllData() {
    try {
      const keys = [];
      for (let index = 0; index < localStorage.length; index++) {
        const key = localStorage.key(index);
        if (key && key.startsWith(NS)) keys.push(key);
      }
      keys.forEach((key) => localStorage.removeItem(key));
      return true;
    } catch (e) {
      console.warn('MnarahStorage.clearAllData failed', e);
      return false;
    }
  }

  /* ---------- Export all methods ---------- */
  return {
    // Core
    get, set, remove, todayStr,

    // Progress
    getProgress, setProgress, ensureFreshPeriod, bumpCount, getCount, isCompleted,

    // Favorites
    getFavorites, toggleFavorite, isFavorite,

    // Stats
    getStats, recordRep, recordPeriodComplete, getStreak,

    // Settings
    getSettings, setSettings,

    // User
    getUser, setUser, clearUser,

    // Location
    getLocation, setLocation,

    // Prayer times
    getPrayerTimesCache, setPrayerTimesCache,

    // Adhan audio
    getAdhanAudio, setAdhanAudio, clearAdhanAudio,

    // Adhan history
    getAdhanHistory, setAdhanHistory, markAdhanPlayed, isAdhanPlayedToday, clearAdhanHistory,

    // Notifications
    getNotificationSettings, setNotificationSettings,

    // Utility
    clearAllData
  };
})();
