/**
 * location.js
 * Wraps the browser Geolocation API. Caches the last known
 * coordinates + timezone in storage so the app works instantly
 * on repeat visits and only re-asks permission when needed.
 */
const MnarahLocation = (() => {
  const FRESH_MS = 12 * 60 * 60 * 1000; // 12h: cache considered "fresh"
  const MAX_AGE_MS = 6 * 60 * 60 * 1000; // browser-level maximumAge for getCurrentPosition

  function getTimezone() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone; }
    catch (e) { return 'UTC'; }
  }

  function requestLocation({ timeout = 8000 } = {}) {
    return new Promise((resolve, reject) => {
      if (!window.isSecureContext) {
        reject(new Error('geolocation-requires-secure-context'));
        return;
      }
      if (!('geolocation' in navigator)) {
        reject(new Error('geolocation-unsupported'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const loc = {
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            timezone: getTimezone(),
            updatedAt: Date.now()
          };
          MnarahStorage.setLocation(loc);
          MnarahStorage.setSettings({ locationEnabled: true });
          resolve(loc);
        },
        (err) => reject(err),
        { enableHighAccuracy: false, timeout, maximumAge: MAX_AGE_MS }
      );
    });
  }

  async function getPermissionState() {
    if (!window.isSecureContext) return 'insecure';
    if (!('geolocation' in navigator)) return 'unsupported';
    if (!navigator.permissions?.query) return 'prompt';
    try {
      return (await navigator.permissions.query({ name: 'geolocation' })).state;
    } catch (e) {
      return 'prompt';
    }
  }

  function getCachedOrRequest() {
    const cached = MnarahStorage.getLocation();
    const fresh = cached && (Date.now() - cached.updatedAt) < FRESH_MS;
    if (fresh) return Promise.resolve(cached);

    return requestLocation().catch(() => {
      // FIX: previously, if a fresh request failed and there was only a
      // *stale* cached location, the stale value was still returned as-is
      // with no way for the caller to know it might be outdated. Now we
      // explicitly flag staleness so the UI can, e.g., show a subtle
      // "location may be out of date" hint instead of treating it as live.
      if (!cached) return null;
      return { ...cached, stale: true };
    });
  }

  // FIX: there was previously no way to clear a stored location — needed
  // for a proper "reset" / sign-out flow, or if the user wants to revoke
  // location-based personalization without touching other settings.
  function clearLocation() {
    MnarahStorage.setLocation(null);
    MnarahStorage.setSettings({ locationEnabled: false });
  }

  return { requestLocation, getCachedOrRequest, getTimezone, getPermissionState, clearLocation };
})();
