/**
 * native.js
 * Bridge for the iOS / Android build (Capacitor). In a browser every method
 * is a safe no-op. On a phone, web timers stop when the app is closed, so the
 * Adhan and reminders are handed to the operating system as scheduled local
 * notifications (works with the app closed).
 *
 * iOS keeps at most 64 pending local notifications and plays notification
 * sounds up to 30 s, so we schedule the next few days only (re-filled every
 * time the app opens) and use a short clip (native-assets/adhan_short.wav).
 */
const MnarahNative = (() => {
  const MAX_PENDING = 60;
  const DAYS = 7;
  let perm = 'unknown';
  let lastSignature = null;
  let localNotificationsPlugin = null;

  const isNative = () => !!(typeof window !== 'undefined' && window.Capacitor &&
    typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());

  function plugin() {
    if (!isNative()) return null;
    const capacitor = window.Capacitor;
    if (localNotificationsPlugin) return localNotificationsPlugin;
    if (capacitor.Plugins?.LocalNotifications) {
      localNotificationsPlugin = capacitor.Plugins.LocalNotifications;
      return localNotificationsPlugin;
    }
    // Capacitor 3+ recommends registerPlugin(); this also supports native
    // plugin headers without relying on the deprecated global Plugins map.
    if (typeof capacitor.registerPlugin === 'function') {
      localNotificationsPlugin = capacitor.registerPlugin('LocalNotifications');
      return localNotificationsPlugin;
    }
    return null;
  }

  const PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  const addMin = (d, m) => new Date(d.getTime() + m * 60000);

  /**
   * Pure. days = [{ date, times: { Fajr: Date, ... } }], t = translate fn.
   * Morning reminder = Fajr + 30 min, evening reminder = Asr + 20 min,
   * after-prayer reminder = prayer + 15 min (when the congregational prayer is usually done).
   */
  function buildSchedule({ days, settings, t, now = new Date(), maxPending = MAX_PENDING }) {
    const items = [];
    const adhan = settings.adhan || {};
    const n = settings.notifications || {};
    days.forEach((day, di) => {
      const base = di * 20;
      PRAYERS.forEach((name, i) => {
        const at = day.times[name];
        const label = t('prayer.' + name);
        if (adhan.enabled && !(adhan.prayers && adhan.prayers[name] === false)) {
          items.push({ id: base + i + 1, at, channel: 'adhan', sound: 'adhan_short.wav',
            title: label, body: t('toast.prayerNow', { prayer: label }) });
        }
        if (n.prayer) {
          items.push({ id: base + 8 + i, at: addMin(at, 15), channel: 'reminders', sound: null,
            title: t('rem.afterPrayerTitle', { prayer: label }), body: t('rem.afterPrayerBody') });
        }
      });
      if (n.morning) items.push({ id: base + 6, at: addMin(day.times.Fajr, 30), channel: 'reminders', sound: null,
        title: t('rem.morningTitle'), body: t('rem.morningBody') });
      if (n.evening) items.push({ id: base + 7, at: addMin(day.times.Asr, 20), channel: 'reminders', sound: null,
        title: t('rem.eveningTitle'), body: t('rem.eveningBody') });
    });
    return items.filter((x) => x.at.getTime() > now.getTime()).sort((a, b) => a.at - b.at).slice(0, maxPending);
  }

  async function refreshPermission() {
    const LN = plugin();
    if (!LN) { perm = isNative() ? 'unsupported' : 'unknown'; return perm; }
    try { perm = (await LN.checkPermissions()).display; } catch (e) { perm = 'unsupported'; }
    return perm;
  }
  async function requestPermission() {
    const LN = plugin();
    if (!LN) return 'unsupported';
    try { perm = (await LN.requestPermissions()).display; } catch (e) { perm = 'denied'; }
    return perm;
  }
  const permissionState = () => perm;

  async function reschedule({ settings, place, methodKey, force = false }) {
    const LN = plugin();
    if (!LN) return { ok: false, reason: 'not-native' };
    if (!place) return { ok: false, reason: 'no-place' };
    const wants = (settings.adhan && settings.adhan.enabled) || (settings.notifications &&
      (settings.notifications.morning || settings.notifications.evening || settings.notifications.prayer));
    const signature = JSON.stringify([MnarahStorage.todayStr(), MnarahI18n.getLang(), place.lat.toFixed(2), place.lon.toFixed(2),
      methodKey, settings.adhan, settings.notifications, settings.prayerAdjust]);
    if (!force && signature === lastSignature) return { ok: true, skipped: true };
    await refreshPermission();
    try {
      const pending = await LN.getPending();
      if (pending.notifications && pending.notifications.length) await LN.cancel({ notifications: pending.notifications });
      if (!wants) { lastSignature = signature; return { ok: true, scheduled: 0 }; }
      if (perm !== 'granted') return { ok: false, reason: 'permission-' + perm };
      try { await LN.createChannel({ id: 'adhan', name: 'Adhan', importance: 5, sound: 'adhan_short.wav', vibration: true, visibility: 1 }); } catch (e) { /* iOS: no channels */ }
      try { await LN.createChannel({ id: 'reminders', name: 'Reminders', importance: 3, vibration: false }); } catch (e) { /* iOS */ }
      const days = MnarahPrayer.computeRange(place.lat, place.lon, new Date(), DAYS, methodKey, settings.prayerAdjust);
      const items = buildSchedule({ days, settings, t: MnarahI18n.t });
      const scheduleResult = await LN.schedule({ notifications: items.map((i) => ({
        id: i.id, title: i.title, body: i.body,
        schedule: { at: i.at, allowWhileIdle: true },
        channelId: i.channel, ...(i.sound ? { sound: i.sound } : {}),
      })) });
      lastSignature = signature;
      return {
        ok: true,
        scheduled: items.length,
        warning: scheduleResult && scheduleResult.warning
          ? scheduleResult.warning.message || 'Exact alarm access is unavailable; notifications may be delayed.'
          : null
      };
    } catch (e) {
      return { ok: false, reason: String(e && e.message || e) };
    }
  }

  return { isNative, buildSchedule, reschedule, refreshPermission, requestPermission, permissionState, MAX_PENDING };
})();
if (typeof module !== 'undefined') module.exports = MnarahNative;
