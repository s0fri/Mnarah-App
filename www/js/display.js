/**
 * display.js: mosque / big-screen display.
 * Open display.html?city=algiers&lang=ar&name=...  (see docs/MOSQUE.md)
 * Prayer times are calculated on the device; nothing is sent anywhere.
 */
(function () {
  'use strict';
  const Q = new URLSearchParams(location.search);
  const L = MnarahDisplayLogic;
  const $ = (id) => document.getElementById(id);

  const lang = ['ar', 'en', 'fr'].includes(Q.get('lang')) ? Q.get('lang') : MnarahI18n.detect();
  MnarahI18n.setLang(lang);
  document.body.dataset.lang = lang;
  document.body.setAttribute('dir', MnarahI18n.isRTL() ? 'rtl' : 'ltr');
  const t = MnarahI18n.t;

  const h12 = Q.get('h12') === '1';
  const rotateSeconds = Number(Q.get('rotate'));
  const rotateMs = Math.min(3600, Math.max(8, Number.isFinite(rotateSeconds) && rotateSeconds > 0 ? rotateSeconds : 25)) * 1000;
  const silenceParam = Q.get('silence');
  const requestedSilence = silenceParam === null ? NaN : Number(silenceParam);
  const silenceMin = Number.isFinite(requestedSilence)
    ? Math.min(60, Math.max(0, requestedSilence))
    : 10;
  const requestedHijriOffset = Number(Q.get('hijri'));
  const hijriOffset = Number.isFinite(requestedHijriOffset)
    ? Math.min(2, Math.max(-2, requestedHijriOffset))
    : 0;
  const iqama = L.parseIqama(Q.get('iqama'));
  const adjustments = {};
  String(Q.get('adjust') || '').split(',').forEach((p) => {
    const [key, rawValue] = p.split(':');
    const prayer = String(key || '').toLowerCase();
    const value = Number(rawValue);
    if (['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(prayer) &&
        rawValue !== undefined && Number.isFinite(value)) {
      adjustments[prayer] = Math.min(30, Math.max(-30, value));
    }
  });

  /* ---- place ---- */
  const city = Q.get('city') ? MnarahCities.byId(Q.get('city')) : null;
  const latitudeParam = Q.get('lat');
  const longitudeParam = Q.get('lon');
  const lat = city ? city.lat : latitudeParam === null ? NaN : Number(latitudeParam);
  const lon = city ? city.lon : longitudeParam === null ? NaN : Number(longitudeParam);
  const validCoordinates = Number.isFinite(lat) && Number.isFinite(lon) &&
    lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
  $('mosqueName').textContent = Q.get('name') || (city ? city.name[lang] : '');
  if (!validCoordinates) {
    const p = $('problem'); p.hidden = false; p.textContent = t('mosque.noLocation');
  }
  const methodKey = MnarahPrayer.resolveMethod({ calculationMethod: Q.get('method') || 'auto' }, { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }, city);

  /* ---- formatting ---- */
  const tf = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: h12 ? 'h12' : 'h23' });
  const tfs = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: h12 ? 'h12' : 'h23' });
  const loc = lang === 'ar' ? 'ar-u-nu-latn' : lang;
  const gregFmt = new Intl.DateTimeFormat(loc, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const hijriFmt = new Intl.DateTimeFormat((lang === 'ar' ? 'ar' : lang) + '-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
  const clean = (s) => s.replace(/\s?(am|pm)/i, (m) => m.toUpperCase());

  /* ---- day state ---- */
  let dateKey = null, day = null, tomorrowFajr = null;
  function loadDay(now) {
    dateKey = MnarahStorage.todayStr(now);
    if (!validCoordinates) return;
    day = MnarahPrayer.computeDay(lat, lon, now, methodKey, adjustments);
    const tm = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12);
    tomorrowFajr = MnarahPrayer.computeDay(lat, lon, tm, methodKey, adjustments).Fajr;
    buildTable(now);
  }

  function prayerLabel(name, now) {
    if (name === 'Dhuhr' && now.getDay() === 5) return t('prayer.Jumuah');
    return t('prayer.' + name);
  }

  function buildTable(now) {
    const table = $('table');
    table.replaceChildren();
    const rows = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
    rows.forEach((name) => {
      const row = document.createElement('div');
      row.className = 'row' + (name === 'Sunrise' ? ' sun' : '');
      row.dataset.name = name;
      const n = document.createElement('span'); n.className = 'name'; n.textContent = name === 'Sunrise' ? t('mosque.sunrise') : prayerLabel(name, now);
      const tm = document.createElement('span'); tm.className = 't'; tm.dir = 'ltr'; tm.textContent = clean(tf.format(day[name]));
      row.append(n, tm);
      if (name !== 'Sunrise') {
        const iq = document.createElement('span'); iq.className = 'iq'; iq.dir = 'ltr';
        iq.textContent = t('mosque.iqama') + ' ' + clean(tf.format(new Date(day[name].getTime() + iqama[name] * 60000)));
        row.appendChild(iq);
      } else { row.appendChild(document.createElement('span')); }
      table.appendChild(row);
    });
  }

  /* ---- adhan sound (optional: ?adhan=1) ---- */
  const wantSound = Q.get('adhan') === '1';
  let audio = null, armed = false;
  const fired = new Set();
  const soundBtn = $('soundBtn');
  if (wantSound) {
    soundBtn.hidden = false; soundBtn.textContent = t('mosque.tapSound');
    soundBtn.addEventListener('click', () => {
      armed = true; soundBtn.hidden = true;
      audio = new Audio('assets/audio/adhan.mp3');
      const volumeParam = Q.get('volume');
      const requestedVolume = volumeParam === null ? 0.8 : Number(volumeParam);
      audio.volume = Number.isFinite(requestedVolume)
        ? Math.min(1, Math.max(0, requestedVolume))
        : 0.8;
      audio.play().then(() => { audio.pause(); audio.currentTime = 0; }).catch(() => {}); // unlock playback
    });
  }
  function maybePlayAdhan(now) {
    if (!armed || !audio || !day) return;
    L.ORDER.forEach((name) => {
      const delta = now.getTime() - day[name].getTime();
      const key = dateKey + name;
      if (delta >= 0 && delta < 5000 && !fired.has(key)) {
        fired.add(key);
        audio.currentTime = 0;
        audio.play().catch(() => { soundBtn.hidden = false; armed = false; });
      }
    });
  }

  /* ---- adhkar rotation (only verified data; hidden if none) ---- */
  const cache = {};
  let contentPromise = null;
  let idx = 0, lastRotate = 0, shown = null;
  async function load(section) {
    if (cache[section]) return cache[section];
    try {
      contentPromise ||= MnarahAdhkarService.load(lang);
      const content = await contentPromise;
      cache[section] = content.sections[section]?.athkar || [];
    } catch (error) {
      console.error('Unable to load verified mosque-display adhkar:', error);
      cache[section] = [];
    }
    return cache[section];
  }
  function sectionFor(now, ph) {
    if (ph.phase !== 'normal') return 'afterPrayer';
    const m = now.getHours() * 60 + now.getMinutes();
    const fajr = day.Fajr.getHours() * 60 + day.Fajr.getMinutes();
    const asr = day.Asr.getHours() * 60 + day.Asr.getMinutes();
    return m >= fajr && m < asr ? 'morning' : 'evening';
  }
  async function rotate(now, ph) {
    if (now.getTime() - lastRotate < rotateMs && shown) return;
    lastRotate = now.getTime();
    const list = await load(sectionFor(now, ph));
    const box = $('adhkar');
    if (!list.length) { shown = null; box.hidden = true; return; }
    const d = list[idx++ % list.length];
    box.hidden = false; shown = d;
    const ar = $('adhkarAr'); ar.textContent = d.text;
    ar.className = 'adhkar-ar fade' + (d.text.length > 520 ? ' xlong' : d.text.length > 240 ? ' long' : '');
    const tr = lang !== 'ar' && d.translations && d.translations[lang];
    const trEl = $('adhkarTr'), cr = $('adhkarCredit');
    if (tr && tr.text) {
      trEl.hidden = false; trEl.lang = lang; trEl.dir = 'ltr'; trEl.textContent = tr.text;
      cr.hidden = false; cr.textContent = t('card.translationBy', { translator: tr.translator, source: tr.source });
    } else { trEl.hidden = true; cr.hidden = true; }
  }

  /* ---- tick ---- */
  function tick() {
    const now = new Date();
    $('clock').textContent = clean(tfs.format(now));
    $('dateGreg').textContent = gregFmt.format(now);
    $('dateHijri').textContent = hijriFmt.format(new Date(now.getTime() + hijriOffset * 86400000));
    if (MnarahStorage.todayStr(now) !== dateKey) {
      const first = dateKey === null;
      loadDay(now);
      if (!first) { location.reload(); return; } // fresh data/code every midnight
    }
    if (!day) return;
    const ph = L.phaseAt(now, day, tomorrowFajr, { iqama, silenceMin });
    const nextBlock = $('nextBlock');
    nextBlock.classList.toggle('iqama', ph.phase === 'iqama');
    if (ph.phase === 'iqama') {
      $('nextLabel').textContent = t('mosque.iqama');
      $('nextName').textContent = prayerLabel(ph.phaseName, now);
      $('nextCount').textContent = L.formatCountdown(ph.iqamaAt - now);
    } else {
      $('nextLabel').textContent = t('mosque.next');
      $('nextName').textContent = prayerLabel(ph.next.name, now);
      $('nextCount').textContent = L.formatCountdown(ph.msToNext);
    }
    const silent = ph.phase === 'prayer' && silenceMin > 0;
    $('silence').hidden = !silent;
    if (silent) {
      $('silenceTitle').textContent = t('mosque.prayerInProgress');
      $('silenceText').textContent = t('mosque.silence');
    }
    document.querySelectorAll('.row').forEach((r) => {
      const n = r.dataset.name;
      r.classList.toggle('upnext', n === ph.next.name);
      r.classList.toggle('now', ph.phase !== 'normal' && n === ph.phaseName);
      r.classList.toggle('past', n !== 'Sunrise' ? day[n] <= now && n !== ph.current : day.Sunrise <= now);
    });
    maybePlayAdhan(now);
    rotate(now, ph);
  }

  /* ---- keep the screen on, work offline ---- */
  async function wake() { try { if (navigator.wakeLock) await navigator.wakeLock.request('screen'); } catch (e) { /* not available */ } }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') wake(); });
  window.addEventListener('online', () => {
    contentPromise = null;
    Object.keys(cache).forEach((key) => delete cache[key]);
    shown = null;
    lastRotate = 0;
    tick();
  });
  wake();
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('service-worker.js').catch(() => {});

  loadDay(new Date());
  tick();
  setInterval(tick, 1000);
})();
