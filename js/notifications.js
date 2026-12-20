/**
 * notifications.js
 * Thin wrapper around the Notification API. Since this is a static
 * PWA (no push server), reminders are scheduled client-side with
 * timers while the app/service-worker is alive, which is sufficient
 * for "while installed" reminders and documented as a limitation.
 */
const MnarahNotifications = (() => {
  const timers = [];

  function supported() {
    return 'Notification' in window;
  }

  async function requestPermission() {
    if (typeof MnarahNative !== 'undefined' && MnarahNative.isNative()) return MnarahNative.requestPermission();
    if (!window.isSecureContext) return 'insecure';
    if (!supported()) return 'unsupported';
    if (Notification.permission === 'default') {
      try {
        return await Notification.requestPermission();
      } catch (e) {
        return Notification.permission;
      }
    }
    return Notification.permission;
  }

  function getPermissionState() {
    if (typeof MnarahNative !== 'undefined' && MnarahNative.isNative()) return MnarahNative.permissionState() === 'unknown' ? 'prompt' : MnarahNative.permissionState();
    if (!window.isSecureContext) return 'insecure';
    return supported() ? Notification.permission : 'unsupported';
  }

  async function notify(title, body) {
    if (!supported() || Notification.permission !== 'granted') return;
    const options = {
      body,
      icon: 'assets/icons/icon-192.png',
      badge: 'assets/icons/icon-192.png',
      dir: MnarahI18n.isRTL() ? 'rtl' : 'ltr',
      lang: MnarahI18n.getLang()
    };

    if ('serviceWorker' in navigator) {
      try {
        const registration = await navigator.serviceWorker.ready;
        await registration.showNotification(title, options);
        return;
      } catch (e) {
        // Fall back to the page API where it is supported.
      }
    }
    try {
      new Notification(title, options);
    } catch (e) { /* some browsers require SW-based notifications */ }
  }

  function clearAll() {
    timers.forEach(clearTimeout);
    timers.length = 0;
  }

  function msUntil(hh, mm) {
    const now = new Date();
    const target = new Date();
    target.setHours(hh, mm, 0, 0);
    if (target <= now) target.setDate(target.getDate() + 1);
    return target - now;
  }

  function scheduleDaily(hh, mm, title, body) {
    const delay = msUntil(hh, mm);
    const id = setTimeout(function fire() {
      notify(title, body);
      timers.push(setTimeout(fire, 24 * 60 * 60 * 1000));
    }, delay);
    timers.push(id);
  }

  function applyFromSettings(settings, prayerTimes) {
    clearAll();
    if (typeof MnarahNative !== 'undefined' && MnarahNative.isNative()) return; // the OS schedules it
    if (!settings.notifications) return;
    if (settings.notifications.morning) {
      scheduleDaily(5, 30, MnarahI18n.t('rem.morningTitle'), MnarahI18n.t('rem.morningBody'));
    }
    if (settings.notifications.evening) {
      scheduleDaily(18, 0, MnarahI18n.t('rem.eveningTitle'), MnarahI18n.t('rem.eveningBody'));
    }
    if (settings.notifications.prayer && prayerTimes) {
      ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].forEach((key) => {
        const label = MnarahI18n.t('prayer.' + key);
        const t = prayerTimes[key];
        if (!t) return;
        const minutes = MnarahPrayer.hhmmToMinutes(t);
        if (minutes === null) return;
        const h = Math.floor(minutes / 60);
        const m = minutes % 60;
        scheduleDaily(h, m, MnarahI18n.t('rem.afterPrayerTitle', { prayer: label }), MnarahI18n.t('rem.afterPrayerBody'));
      });
    }
  }

  return { supported, requestPermission, getPermissionState, notify, scheduleDaily, applyFromSettings, clearAll };
})();
